# W19-A2 PROGRESS

- ID: W19-A2（第 2 次派发，首次因系统故障未启动，从零开始；审计报告 B1/B4 已就位）
- 任务: #11（管道平行贴着输出物品建筑的首个管道贴图选择）、#29（物品源渲染有问题）
- 所有权文件: src/game/mindustry/world/blocks/distribution.ts、src/game/mindustry/world/blocks/transport2.ts
- 开始时间: (见下)
- 附加工单: B1 §6 移交清单 10 项（P1-2 LiquidRouter.acceptLiquid / P1-3 DirectionalUnloader / P1-4 ItemBridge 交互 / P2-1 instantTransfer / P2-2 74/14 / P2-3 StackConveyor 旋转反相 / P2-4 overwrote / P2-5 unitOn / P2-7 drawSelect 族 / P2-8/12）+ B4 R7 RouterBuild controlled-unit

## Step 0: 启动
- 已读 W19-SHARED-BRIEF.md / W19-B1.md / W19-B4.md
- Java 参考实际路径: **/tmp/mindustry-ref/core/src/mindustry/**（简报中的 /tmp/mindustry-ref/mindustry/... 不存在——B1 已注明，无 arc/ 子树）
- 待办: 验证 Java 参考路径 → grep 基线 → 逐项修复 → #11/#29 live repro → lint → 最终报告

## Step 1: 基线 grep 验证（B1/B4 断言核对）
- ✅ ItemSource 修复已在基线（B4 验证过）: rate `60/(itemsPerSecond ?? 100)` distribution.ts L3134、produced() L3138、ghost drawPlanConfig L3301+apply.ts L725-735、draw/drawSelect L3090-3123 — 与 ItemSource.java L57-103 逐句一致
- ✅ P1-1 rotatedOutput=false: **W19-D1 已落地 blocks-def.ts**（DuctRouterBlock L1523 / OverflowDuctBlock L1563，StackRouter 继承）→ B1 说的 #11 隐藏根因已在 blocks 侧修复；D1 确认 distribution.ts `blockRotatedOutputAt` L1037-1042 直接调 `oblock.rotatedOutput()` → override 自动生效，distribution.ts 无需改
- ✅ Duct.blends/buildBlending 静态对照完成（ductBlends L1166-1182 vs Duct.java L87-103；blendsArmoredDuct L1104-1119 vs L87-93 含 isDuct 门控；lookingAtEither L1076-1085；buildBlendingCore L1256-1296 vs Autotiler.java L101-138；bits[4] via blockSquareSprite vs NON_SQUARE_SPRITES）——**逐句 1:1，无 #11 侧缺口**。剩余 #11 验证 = live repro（D1 的 rotatedOutput 落地后的视觉确认）
- ✅ blocks.ts bridge-conveyor 数值: speed=74 (L2565)、bufferCapacity=14 (L2567)——distribution.ts L2537/L2544 硬编码 50/40 待修（P2-2）
- ✅ blocks-def.ts DirectionalUnloaderBlock: solid=true ctor，但 blocks.ts L2701 `b.solid=false` 覆盖 + 缺 clearOnDoubleTap/drawCached——blocks.ts 归 D1，报告中移交；ctor 缺 clearOnDoubleTap → 双击清除配置不生效（Java L43 true）
- ✅ atlas 区域齐全（strings sprites.aatls）: item-source/cross-full/center/source-bottom/unloader-center/duct-unloader-center/duct-unloader-arrow/duct-unloader-top 均在
- ✅ blockconfig.ts buildConfiguration 已有 DirectionalUnloaderBuild 分发（L328-330 ItemSelection grid）——但 apply.ts 没注册 b.config('Item')（configure 无 handler）→ P1-3 需补 apply.ts 接线
- ✅ ItemBridge Java 全文已读（ItemBridge.java L82-115/L223-303/L441-492）；Conveyor.java L192-251；Sorter/OverflowGate/DuctRouter/LiquidRouter/StackConveyor/DirectionBridge/BufferedItemBridge 全文已读
- ✅ 端口 API 核实: Draw.mixcol(color,1)/mixcol(null)；Lines.square(3-arg=轴对齐)/squareRot(x,y,r,rot)=Java 4-arg；Drawf.dashLine/square；Fill.square=半径制；Draw.reset() 清 color+mixcol+scl+stroke；storage.ts 不 import distribution（加 storage import 无环）；effects.ts 不 import distribution（加 Pal import 无环）；Unit.impulse(x,y) 存在（unit.ts L583）；building.ts 有 canUnload L1237/itemTaken L1274/overwrote L924/configured 分发 L917
- ✅ inputhandler.ts（A5 文件，只读）: onConfigureBuildTapped 派发在 L3664-3678（blockconfig.showConfig→configTapped 前提）；hover drawSelect 派发 L4835；ghost isAutotiler 名单 L4919-4931（不含 stack conveyor/duct-bridge——A5 侧扩展，报告移交）

## Step 2: 代码修复（进行中）
按 B1 §6 顺序: P1-2 → P1-3 → P1-4+P2-6 → P2-1 → P2-2 → P2-3 → P2-4 → P2-5 → P2-7 → P2-8/10/12 → R7 RouterBuild controlled-unit

