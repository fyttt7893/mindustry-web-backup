# W19-B1 进度日志
- ID: W19-B1
- 任务: #25a 传送带/管道只读审查（distribution.ts + transport2.ts vs Java distribution/ + storage/）
- 所有权: 只读。绝不修改任何代码文件。
- 开始时间: W19 波次

## 环境
- 简报写的 `/home/z/mindustry-ref` **不存在**；实际 Java 参考在 **`/tmp/mindustry-ref`**（v159，含 world/blocks/distribution/ 20 个 Java 文件 + storage/ 3 + sandbox/ 6）。
- port 侧：distribution.ts 3336 行、transport2.ts 1213 行、storage.ts 539 行。

## 步骤
1. [完成] 盘点：Java distribution/ = ArmoredConveyor, BufferedItemBridge, ChainedBuilding, Conveyor, DirectionBridge, DirectionLiquidBridge, DirectionalUnloader, Duct, DuctBridge, DuctJunction, DuctRouter, ItemBridge, Junction, MassDriver, OverflowDuct, OverflowGate, Router, Sorter, StackConveyor, StackRouter（20 个，无 Splitter/InvertedSorter/ConveyorPlacement 独立文件）。
2. [完成] 通读 port 侧 distribution.ts（3336 行）: ConveyorBuild/RouterBuild/JunctionBuild/SorterBuild/OverflowGateBuild/DuctBuild/DirectionBridgeBuild/DirectionLiquidBridgeBuild/OverflowDuctBuild/ItemBridgeBuild/BufferedItemBridgeBuild/LiquidBridgeBuild/DuctRouterBuild/DuctJunctionBuild/DirectionalUnloaderBuild(空壳)/LiquidBlock+Conduit+LiquidRouter+LiquidJunction/ItemSource+LiquidSource+ItemVoid + Autotiler 全套(blends/buildBlending/getTiling/sliced/topHalf/botHalf) + drawPlanRegion 全家。
3. [完成] 通读 transport2.ts（1213 行）: StackConveyorBuild(完整状态机)/StackRouterBuild/MassDriverBoltType+MassDriverBuild(全流程含 fire/handlePayload/config/write/read)。
4. [进行中] 逐 Java 类对照。
