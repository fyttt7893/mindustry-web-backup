# W25-A3 PROGRESS (Issue 2: Java 水体边缘渲染查证)

## 心跳记录
- [2026-02-27 T0] 任务启动。环境确认：`/home/z/mindustry-ref/Mindustry-160.8`。
- [T0] **发现 #1：v160.8 不存在 `graphics/WaterRenderer.java`**（graphics/ 目录无此文件）。
  水面渲染实际由 `FloorRenderer` + `CacheLayer` + `Shaders.water`(SurfaceShader, 使用 `core/assets/shaders/water.frag`) 完成。
  water.frag 已精读：全屏贴图扰动 + sin 噪声波光 + `alpha = min(sampled.a*100, 1)`（alpha 放大100倍，几乎不透明化）。
- [T1] 精读 FloorRenderer.java、CacheLayer.java、Floor.java、Shaders.java(SurfaceShader)、Blocks.java(水体 floor 定义)。
- [T2] 查 water.frag / screenspace.frag 中的边缘计算。
- [T3] 检查 tainted-water / sand-water 等混水 floor 的 blends 机制与 edge sprite 命名。
- [T4] JS 端对照（src/game/ 下 water/floor 渲染对应文件，只读）。
- [T5] 产出 SPEC：/home/z/my-project/agent-ctx/W25-A3-SPEC.md。
