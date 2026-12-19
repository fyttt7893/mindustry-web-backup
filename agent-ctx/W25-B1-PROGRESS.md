# W25-B1 进度（Issue 1: Ground Zero 胜利链修复）

## T1 复核 A2 根因 — ✅ 已确认（引行号）

**JS 端根因链（确认）**：
1. `src/game/mindustry/world/blocks/logicblocks.ts` L618-672 `readCompressed()`：装载存档时（`read()` revision>=1 → L780-782）**立即**调 `updateCode(code)`（L668）装配 mlog。
2. `updateCode` (L299) → `LAssembler.assemble` → `LParser.var()` (`src/game/mindustry/logic/lparser.ts` L321-323)：`logicVars.get(symbol)` 查不到内容常量 → `@duo`/`@sharded` 被解析为**普通变量**（putVar，objval=null）。
3. 内容常量只在 `initLogicEnv()`（`src/game/mindustry/logic/env-binding.ts` L678-732 registerContent/registerTeam）注册，而它只在首个处理器 tick（`LogicBuild.updateTile` L451 → `tickLogicEnv()` L839-840）或显式 `currentEnv()` 时运行。
4. `logicVars.get()` (`src/game/mindustry/logic/logic.ts` L2026-2032) 只跑 `init()`（基础常量 L1821，**不含**内容常量）。

→ 首次进图（会话内无先前 tick）：装配发生在常量注册之前 → fetch/sensor 空转 → duoAmmo 永不置位。与 A2 复现完全吻合。

## T2 Java 查证 — 进行中

## T1b 调试深挖（/tmp/w25/b1/debug1-16）— 重要修正
1. **根因 A 确认（主根因）**：`readCompressed()`（logicblocks.ts L618-672）装载时**立即** `updateCode`（L668）装配 mlog；`LParser.var`（lparser.ts L321-323）查不到内容常量时 @duo/@sharded 变普通变量。Java 对照：**ContentLoader.java L107 `logicVars.init()` 在游戏启动期**（content init 后）执行，早于任何地图装载 → Java 装配时必命中。JS 端只在首个处理器 tick 注册（env-binding.ts L839-840）→ 首载装配失败。✅ 与 A2 结论一致。
2. GZ 世界处理器共 5 个（debug2 dump）：
   - #1 (94,42)：getflag spawnWave → spawnwave natural 10
   - #2 (95,42)：getflag allowWaves → setrule waveSending true + setrule waveTimer true
   - #3 (96,42)：fetch build @sharded @scatter → sensor @ammo → setflag scatterAmmo
   - #4 (94,43)：getflag mineOver → setflag mineOver false + setrule mapArea 10 0 0 256 256 + cutscene
   - #5 (96,43)：fetch build @sharded @duo → sensor @ammo → setflag duoAmmo
   - **波次门控 = 处理器 mlog 自己消费 flag（Java 端无 flagAdded/flagRemoved 引擎监听 — 已全文搜索证实）**
3. **次要发现（影响验证脚本，非产品 bug）**：
   - sector-save.ts L325-332 PlayEvent 监听在 beginRun 后把 sector save 存盘（Java Control.playNewSector 1:1）；第 2+ 次同会话加载走 tryResumeSectorSave resume 路径 → applyPendingResume 替换 state.rules → objectivesRuntime 重建 executor → **测试脚本持有的旧 executor 不再更新**（真实客户端 hud.ts L1542 每帧重新 sync，不受影响）。A2 观察到的"次载成功/失败"差异实为 resume 副作用。
   - debug14 证明：单次加载 + 显式 env init → duoAmmo 置位 + FlagObjective #15 完成 + 6 objectives 5 ticks 内完成 ✓ objectives 语义链路完好。
4. **objectives complete() 语义 JS↔Java 已逐条 1:1 核对**（mapobjectives.ts L787-1082 vs MapObjectives.java L359-722）✓ 无需改动。
5. FetchStatement/FetchI 参数序 1:1（lexecutor.ts L3126-3142 vs LStatements.java L1911-1957）✓。

## T3 修复方案（定稿）
**修改 `logicblocks.ts` `updateCode()`：parse 前调 `initLogicEnv()`**（幂等）——等价 Java「常量注册先于一切装配」时序。覆盖 readCompressed/read/configuredLink/applyConfig 全部装配入口。

## T4 无头验证 — ✅ 全部通过（/tmp/w25/b1/）
- **gzrun4.ts（A2 复现脚本回归）**：`[1st load, no env init] duoAmmo flag set: true`（修复前 false）→ 主根因修复生效。2nd/3rd 载 false = sector-save resume 副作用（PlayEvent 存档 → 次载 resume → 旧 executor 引用过时；真实客户端每帧 sync 不受影响，非产品 bug，详见 /tmp/w25/b1/debug15-16）。
- **verify-final.ts（本次新增，无 env 预调用、首载全链）**：
  - STEP1 首载装配 @duo/@sharded 注册 ✓
  - STEP2 duoAmmo 置位 ✓
  - STEP4 17/17 objectives + waveTimer/waveSending true（allowWaves→处理器 setrule 链）✓
  - STEP6 wave10+enemies0+!isSpawning → **CAPTURED true + rules.waves false + research.isSectorCaptured('serpulo',170) true** ✓
  - STEP7 frozenForest 下一关解锁（capture+junction/router 研究 → checkAutoUnlocks）✓
  - ALL CHECKS PASSED
- **gzvict.ts（A2 原版回归）**：duoAmmo true；timer 修复后 4800 ticks 只到 8/17（**正确**——原版之所以 17/17 是 timer 短 60 倍 bug）；暴力跳 wave10 仍 CAPTURED true。
- `bun run lint` → 0 错误；`bunx tsc --noEmit -p tsconfig.check.json` → 0 错误（TS7.1.2 bunx 默认 + TS5.9.3 双口径）。

## 修改文件清单（3 个）
1. `src/game/mindustry/world/blocks/logicblocks.ts` — updateCode() 前置 initLogicEnv()（主修复；Java 依据 ContentLoader.java L107）
2. `src/game/mindustry/logic/mapobjectives.ts` — TimerObjective duration @Second ×60 修正（Java 依据 MapObjectives.java L518 @Second + L544 text()/60）
3. `src/game/mindustry/input/inputhandler.ts` — BuildPlan.set() 1:1 移植（BuildPlan.java L133-140）+ rebuildArea addBuild cast（typecheck）

## 遗留
- launchanim→announce→labelStyle 的 setStyle null throw：headless 无 styles 时 console.error（Time.run 已 catch，浏览器有 styles 不触发）——非本任务范围。
- 浏览器端「胜利界面」= capture announce（dialogs-messages.ts L203 已实现，Java HudFragment L261-266 1:1）+ GameOverDialog（失败面）；capture 后玩家自由行动 = Java 语义。浏览器验收由后续代理执行。
