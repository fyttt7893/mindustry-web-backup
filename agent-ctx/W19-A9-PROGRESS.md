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
