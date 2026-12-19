# W25-A3 PROGRESS (Issue 2: Java 水体边缘渲染查证)

## 心跳记录
- [T0] 任务启动。环境确认：`/home/z/mindustry-ref/Mindustry-160.8`。
- [T0] **发现 #1：v160.8 不存在 `graphics/WaterRenderer.java`**。水面渲染实际由
  `FloorRenderer` + `CacheLayer.ShaderLayer`(effectBuffer FBO + blit) + `Shaders.water`
  (`core/assets/shaders/water.frag`) 完成。water.frag 已精读（α = min(a*100,1)）。
- [T1] 精读 FloorRenderer.java（全 541 行）、CacheLayer.java（全 114 行）、
  Floor.java（全 445 行）、ShallowLiquid.java、StaticWall.java、Shaders.java(SurfaceShader)、
  Blocks.java 水体 floor 定义、Renderer.java L41/168/317-318/336-340、
  SettingsMenuDialog.java L529（animatedwater 默认 true）。
- [T2] 解析 `edge-stencil.png`(96×96) alpha 形状：中心格不透明(均值253.5)、
  四边中格为单向渐变(49/38/44/37)、四角格近透明(6-8)。
  arc `TextureRegion.split` 语义判定 = **[col][row]**（row 0=图像顶部）——
  由 StaticWall.java L61 `split[x%2][1-y%2]`、Floor.java L268 tiling `[x][h-1-y]`
  双调用点 + stencil 渐变方向三方交叉验证。
- [T3] 解析 JS 端 `sprites.aatls`（复刻 region.ts parseAatls 逻辑）：确认
  shallow-water-edge/deep-water-edge/sand-floor-edge/tainted-water-edge 等 96×96
  edge 区域与 sand-water1-3/darksand-water1-3 全部存在于 sprites2.png（环境页）；
  采样像素验证 edge 贴图内容正确（水色/沙色渐变，非黑）。
- [T4] JS 对照精读：blockrenderer.ts（FloorRendererImpl L1592-1941、WATER_FRAG L675-712、
  SurfaceShaderFx L931-1045、EffectBuffer L1049-1107、floorDrawEdges L1229-1275、
  floorDrawNonLayer L1277-1312、floorEdgeGrid L1535-1549、splitGridUV L1554-1575）、
  renderer.ts（clearColor 黑 L151、Draw.scl=0.25 L257-259）、blocks.ts L773-847、
  menubg.ts L65-71/L551-552（W4-a 已修复的正确索引）。
- [T4] **发现 #2（核心）：blockrenderer.ts 的 edge 3×3 格子索引转置**。
  JS splitGridUV 产出 [row][col]（row 0=图顶），而 floorDrawEdges L1270 /
  floorDrawNonLayer L1307 用 Java 原文下标 `edges[rx][2-ry]` = `grid[1-dx][1+dy]`
  （= row=1-dx, col=1+dy）；Java 真实语义 = 图像(col=1-dx, row=1+dy) =
  `grid[1+dy][1-dx]`。两者转置 → 东西邻用竖向渐变格、南北邻用横向格、角格镜像。
  menubg.ts L69-71 头注明确记载这正是"floor blending look torn/absent"的原因，
  W4-a 已在 menubg 修复；W9/W12 的"逐字移植"把转置重新带回 blockrenderer.ts。
- [T5] 查证 W4-a-menubg.md / W2-f-blockrenderer.md / W24-6-PROGRESS.md / vlm-blacksq.json
  交叉确认历史结论（W24: 黑块≠水渲染缺陷，= staticFog；但本轮发现真实存在的算法级
  边缘缺陷 = 转置索引）。
- [T6] 产出 SPEC：`/home/z/my-project/agent-ctx/W25-A3-SPEC.md`（含 §8.2 转置缺陷、
  §8.4 黑块候选排序、§9 修复建议）。
- [T7] 任务完成，最终报告已发出（中文，含 Java 精确算法 + JS 差异 + 黑块机制结论）。
