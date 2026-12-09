# W19-A4 Progress — Bars 状态不全 (#10) + B1/B2 移交项（第 2 次派发）

- ID: W19-A4, 任务: #10（建筑悬停右下角物品栏上方 Bars 显示状态不全，例如电力节点的电力增加等）
- 独占文件: ui/hud.ts, world/block.ts, world/building.ts, world/power.ts, world/blocks/power2.ts
- 开始: 2026-12-09 18:24 UTC
- 移交待办: ① B2/F4 hud.ts L400-405 Bar 标签 parentAlpha；② B1 §5 building.ts L604-607 relativeToEdge 语义反转；③ #10 残余 bars 缺口

## Step 1 — 现状核查（W18-A4 merge 回的 7 项修复）
- grep hud.ts: displayBuildingBars 已含 PowerNode(balance+batteries+connections)/PowerSource/BeamNode/
  PowerGenerator/ConsumeGenerator/NuclearReactor/Drill/BeamDrill/Pump/SolidPump/WallCrafter/
  GenericCrafter/AttributeCrafter/HeatCrafter/HeatProducer/HeatConductor/ForceProjector/
  OverdriveProjector/Turret-heat/ItemTurret-ammo/Unloader+ItemSource+LiquidSource+LiquidJunction+
  LiquidVoid+DirectionalUnloader 移除/UnitFactory/Reconstructor/PayloadDeconstructor/CoreBlock-capacity
  → W18-A4 的修复已全部在基线。✓
- Java setBars 全量清单（grep /tmp/mindustry-ref 41 处 override）已取得，待逐项对照。
