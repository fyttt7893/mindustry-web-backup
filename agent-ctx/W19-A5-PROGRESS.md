# W19-A5 PROGRESS — 输入处理（#6建造 #8滚轮 #12拖动桥接 #14路由器预览 #31管道预览连接）

- ID: W19-A5（第 2 次派发；首次因系统故障未启动，本文件为新起点）
- 任务号: #6(建造部分) #8 #12 #14 #31
- 所有权: src/game/mindustry/input/inputhandler.ts（独占）
- 开始时间: 2025-01-10（本轮会话）
- 交接: A7 移交 setPlayerBuilderProbe 惰性化；B1 移交 drawPlanConfigTop 拖拽链路预演。

## 日志

- [启动] 读 W19-SHARED-BRIEF / W19-A7-PROGRESS / W19-B1 / W18-A12-PROGRESS。
  inputhandler.ts 现状 5707 行（新基线 merge 回后）。setPlayerBuilderProbe 注册在 L5587（模块作用域）。
  calculateBridges/changePlacementPath/handlePlacementLine 在 L2493-2890（已在位）。
