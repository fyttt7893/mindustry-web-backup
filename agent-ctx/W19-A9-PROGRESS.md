# W19-A9 PROGRESS — io/maps/research/logic/techtree/teams (Items #16 #21 #24)

- ID: W19-A9
- 任务号: #16 单位上限=0, #21 编辑器地图状态未保存, #24 赛普罗第一章无法解锁上方内容
- 所有权: src/game/mindustry/io/**, maps/**, game/research.ts, game/logic.ts, content/techtree.ts, core/teams.ts
- 开始时间: W19 波次
- 日志:

## Round 1 — 基线验证
- 已读 W19-SHARED-BRIEF.md（§0.5：镜像 c401a18 是 09:08 快照，W18-A10 的 saveSectorAtCapture 修复 11:0x 落地 → 大概率不在镜像，需重建）。
- 已读 W18-A10-PROGRESS.md 全文（round 1-7）。关键结论：
  - #24 修复链 = dialogs-campaign.ts +549（isCaptured/isAttacked/allowNumberedLaunch L366-370、canSelect serpulo L1422-1425、expandTable 等）+ research.ts saveSectorAtCapture (L820-838) + logic.ts sectorCapture 尾部 hook (L308-312)。
  - GAP 根因：Java Logic.java L394-425 sectorCapture 捕获时立即 saveSector（"save, just in case"）；port 只在 run 结束 bank → 硬重载丢 bestCoreType → 编号邻居保持锁定。
- 下一步：grep 当前基线验证哪些在、哪些丢。

## Round 2 — 基线 grep 结果
- `saveSectorAtCapture`：**基线 0 命中 → 确认丢失，需重建**（W18-A10 round 7 修复 11:0x 落地，晚于镜像 c401a18 09:08 快照）。
- `allowNumberedLaunch`：**已在基线**（dialogs-campaign.ts L362-370/L1416-1447/L2039-2047）→ W18-A10 round-5 的 dialogs-campaign.ts +549 修复已在（b15f4d7/bce5da4 早于镜像快照或被镜像合并）。
- `unitCap`：teams.ts L298 getter 在位（从 cores 求和 unitCapModifier）；world.ts L106 WorldLoadEvent 里 registerCore；hud.ts L1714-1723 unitsGetCap（A4 所有，只读）。content blocks.ts L3519-3588: unitCapModifier 8/16/24/15/15/15。
- Java 参考恢复：`/tmp/mindustry-ref`（git tag **v159.7**，工作树 sparse）。已把 Logic.java/Saves.java/MapEditorDialog.java/HudFragment.java/Units.java/Teams.java/Blocks.java/CoreBlock.java/SectorPreset.java/SerpuloTechTree.java/SerpuloPlanetGenerator.java/PlanetDialog.java/Objectives.java/Universe.java/SectorInfo.java/Control.java 提取到 agent-ctx/tmp/w19a9-ref/。
- 下一步：逐问题 Java 对照。

## Round 3 — #16 静态对照（Java）
- Java Units.java L119-125 `getCap`: `(team==waveTeam&&!pvp) || (isCampaign&&team==waveTeam) || disableUnitCap || ignoreUnitCap → MAX`；否则 `max(0, unitCapVariable ? rules.unitCap + team.data().unitCap : rules.unitCap)`。port hud.ts L1714-1723 / production.ts L937-939 / payloads.ts L577-579 / env-binding.ts L470-479 全部同公式（env-binding 是 L470 版）。
- Java BlockIndexer.java L216/L614：`data.unitCap ±= tile.block().unitCapModifier`（字段累加）；port 改为 getter 求和（teams.ts L298-304，cores.length 求和 unitCapModifier）——等价，已验证。
- Java Blocks.java L3138/3150/3163/3185/3202/3220 = 8/16/24/15/15/15；CoreBlock.java L78 ctor 默认 10。port blocks.ts L3519-3588 与 blocks-def.ts L3012(=10) 一致 ✔。
- Java HudFragment 无独立 unit cap 显示 → 用户看到的 0 就是 UnitFactory/Reconstructor 的 bar.unitcap（hud.ts L3044-3058，A4 文件只读）。
- 数据链疑点需浏览器 eval 验证：`sharded.data().cores.length`、`.unitCap`、`cores[0].block.unitCapModifier`、`state.rules.unitCap`、`unitCapVariable`。

## Round 4 — #24 修复落地（saveSectorAtCapture 重建）
- research.ts：新增 `saveSectorAtCapture()`（L855-879，插在 bankOnRunEnd 之后）——同 bankCurrentSectorItems 的 keys（sector-items/bestcore/wave），不 arm bankedRunKey；Java 依据 Logic.java L416-418（"save, just in case"）+ Saves.java L253-262 + SectorInfo.prepare L197-220。researchApi 导出已加（L1461）。
- logic.ts：L58 import 增加 saveSectorAtCapture；sectorCapture 尾部 L308-315 调用 hook。
- 其余 W18-A10 round-5 链已在基线确认：dialogs-campaign.ts isAttacked/isCaptured L348-367、updateBaseCoverage L459-465、expandTable/rebuildList L1180-1287、findLaunchCandidate L2036-2088、sectorRect L699-755；techtree.ts L695-704 frozenForest 节点 = SerpuloTechTree.java L450-455 ✔。
- 下一步：#21 编辑器 Java 对照（MapEditorDialog.java）。

## Round 5 — #21 验证（静态）
- W18-A9 的编辑器 WIP 持久化修复**已全部在基线**（dialogs-editor.ts L809-981：scheduleWipSnapshot/writeWipSnapshot/clearWipSnapshot/tryResumeEditorSession + pagehide flush；hooks 在 L498/514/538/607/616/670/2830/2872/2889-2907/3704/3839/4099）。Java 对照确认：编辑器无 autosave/临时文件（内存 only），唯一持久化是 save() → maps.saveMap（MapEditorDialog.java L395-448）；tryExit confirm 丢弃（L791-797）；新开编辑器 = 空白 200x200（shown L296-302）。W18-A9 的 web 适配（重载=进程被杀，快照续会话）与该语义一致。
- #21 待办：浏览器验证（画图→reload→恢复；Quit confirm→丢弃）。#16 待浏览器 eval 探针。#24 已改完待验证。
