# W19-A2 PROGRESS

- ID: W19-A2（第 2 次派发，首次因系统故障未启动，从零开始；审计报告 B1/B4 已就位）
- 任务: #11（管道平行贴着输出物品建筑的首个管道贴图选择）、#29（物品源渲染有问题）
- 所有权文件: src/game/mindustry/world/blocks/distribution.ts、src/game/mindustry/world/blocks/transport2.ts
- 开始时间: (见下)
- 附加工单: B1 §6 移交清单 10 项（P1-2 LiquidRouter.acceptLiquid / P1-3 DirectionalUnloader / P1-4 ItemBridge 交互 / P2-1 instantTransfer / P2-2 74/14 / P2-3 StackConveyor 旋转反相 / P2-4 overwrote / P2-5 unitOn / P2-7 drawSelect 族 / P2-8/12）+ B4 R7 RouterBuild controlled-unit

## Step 0: 启动
- 已读 W19-SHARED-BRIEF.md / W19-B1.md / W19-B4.md
- 待办: 验证 Java 参考路径 → grep 基线 → 逐项修复 → #11/#29 live repro → lint → 最终报告
