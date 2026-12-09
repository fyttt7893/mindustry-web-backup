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
