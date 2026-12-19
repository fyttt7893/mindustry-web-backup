# W25-B1 进度（Issue 1: Ground Zero 胜利链修复）

## T1 复核 A2 根因 — ✅ 已确认（引行号）

**JS 端根因链（确认）**：
1. `src/game/mindustry/world/blocks/logicblocks.ts` L618-672 `readCompressed()`：装载存档时（`read()` revision>=1 → L780-782）**立即**调 `updateCode(code)`（L668）装配 mlog。
2. `updateCode` (L299) → `LAssembler.assemble` → `LParser.var()` (`src/game/mindustry/logic/lparser.ts` L321-323)：`logicVars.get(symbol)` 查不到内容常量 → `@duo`/`@sharded` 被解析为**普通变量**（putVar，objval=null）。
3. 内容常量只在 `initLogicEnv()`（`src/game/mindustry/logic/env-binding.ts` L678-732 registerContent/registerTeam）注册，而它只在首个处理器 tick（`LogicBuild.updateTile` L451 → `tickLogicEnv()` L839-840）或显式 `currentEnv()` 时运行。
4. `logicVars.get()` (`src/game/mindustry/logic/logic.ts` L2026-2032) 只跑 `init()`（基础常量 L1821，**不含**内容常量）。

→ 首次进图（会话内无先前 tick）：装配发生在常量注册之前 → fetch/sensor 空转 → duoAmmo 永不置位。与 A2 复现完全吻合。

## T2 Java 查证 — 进行中
