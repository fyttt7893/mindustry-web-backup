# W25-A4 — Issue2 JS 水渲染现状盘点 + 水体边缘黑块根因定位

任务：纯静态定位 JS 版「水体与陆地交界的边缘黑块（非水体中心）」根因（未启动浏览器，未改任何 src 文件）。
结论先行：**首位根因 = FloorRendererImpl.drawFloor 的层绘制顺序未按 CacheLayer id 排序（Java `drawnLayers.sort()` 缺失），导致液体 FBO blit 画在 normal 层之后，把 `min(a*100,1)` α增益后的水岸 edge 泄漏片变成不透明近黑楔形，盖在已画的陆地贴图上。**

---

## 1. JS 端水体渲染实现盘点（canvas/WebGL 全路径）

JS 移植**没有独立的 WaterRenderer**（v160.8 Java 也没有——水是普通 Floor + CacheLayer ShaderLayer 路径）。全部水渲染在：

| 路径 | 文件:行号 | 说明 |
|---|---|---|
| 液体层 FBO+shader（默认） | `src/game/mindustry/graphics/blockrenderer.ts` L642-1107 | `animateWaterOn()`(L653-655, settings 'animatedwater' 默认 true) 开启时：`EffectBuffer`(L1049-1107, 屏幕大小 FBO, LINEAR+CLAMP) → `SurfaceShaderFx`(L930-1045) 用逐字移植的 `WATER_FRAG`(L675-712) blit。同为 ShaderLayer 的 mud/tar/slag/arkycite/cryofluid/space 各有 frag（L714-928） |
| 液体层直绘路径 | 同文件 L1829-1835 `drawLayerRange` → `StaticMeshRenderer.drawSegments`(L606-630) | animateWater=false 或 shader/噪声贴图未就绪（`liquidFxFor` L1839-1873 的 fallback）时直接画 mesh，blend `SRC_ALPHA/ONE_MINUS_SRC_ALPHA` |
| 地形缓存（水底图/edge/墙） | 同文件 `FloorRendererImpl` L1592-1941 | chunk=30×30，`cacheChunkLayer` L1729-1768 三分支 1:1 Java（墙/floor.drawBase/drawNonLayer）；`floorDrawBase` L1346-1358（含液体 overlayAlpha 重绘 L1353-1357） |
| 水系 floor 内容定义 | `src/game/mindustry/content/blocks.ts` L773-847 + L971-973 | `water=FloorBlock('shallow-water')` cacheLayer=water variants=0；`deepwater/deepTaintedWater/taintedWater`；`ShallowLiquidBlock('sand-water'/'darksand-water'/'darksand-tainted-water')` `.set(liquid, floor)` L971-973（对齐 Java Blocks.java L210-282/L411-413） |
| edge 贴图网格 | 同 blockrenderer.ts L1521-1549 `floorEdgeGrid`（`<blendGroup.name>-edge` 96×96 split 3×3）+ L1229-1275 `floorDrawEdges`（1:1 Java Floor.drawEdges/doEdge/realBlendId） |
| autotile（非水，相关土地） | `src/game/mindustry/graphics/floorrenderer.ts`（W21-A2） | 与本问题无关，已修复 |
| 其它"水"渲染（非本次问题） | minimap.ts / fogrenderer.ts / planet3d.ts / puddles.ts | 各自独立，不参与地形层序 |

无 canvas2D 后备路径；渲染全部走 `platform/graphics.ts` + `arc/graphics/gl.ts` 的 WebGL。

## 2. 贴图/图集盘点（water 相关 sprite）

对 `public/assets/sprites/sprites.aatls`（官方 v159.7 release 图集，含 5143 区域、4 页）逐字节解析验证：

- 水体 floor 主贴图齐全：`shallow-water`, `deep-water`, `tainted-water`, `deep-tainted-water`, `sand-water1..3`, `darksand-water1..3`, `darksand-tainted-water1..3`（ShallowLiquid 生成的预混贴图）。
- **`-edge` 泄漏边贴图齐全（共 59 个）**，水系 7 个全在：`shallow-water-edge`, `deep-water-edge`, `tainted-water-edge`, `deep-tainted-water-edge`, `sand-water-edge`, `darksand-water-edge`, `darksand-tainted-water-edge`。
- 像素级 alpha 实测：水主贴图**全不透明**（min=255）；`*-edge` 96×96 分 3×3，中心格 [1][1] 近全不透明（mean 253），8 个边格**部分透明**（mean 7-49，内角峰值 ~237-252）——即水岸泄漏片天然带 α≈0.02..0.93。
- 没有名为 `water` 的裸贴图（Java `water` floor 就叫 `shallow-water`，Blocks.java L224），**不是缺失**。

## 3. 水陆交界 tile 的绘制路径 + 候选机制逐项验证

交界处两层 mesh 的内容（1:1 Java，已用 headless 探针实测确认）：
- **water 层 mesh**：水 tile 的 drawBase（不透明水贴图） + **陆地 tile 的 `floorDrawNonLayer(tile, water)`（blockrenderer.ts L1277-1312）**——把水 floor 的 `-edge` 3×3 泄漏片画到岸侧陆地 tile 上（合成 60×32 世界实测：117 个此类 quad，区域名 `shallow-water-edge:0-0/0-1/0-2/1-0/1-2/2-0/2-1/2-2`）。Java Floor.drawNonLayer（Floor.java L343-361）同样如此，mesh 内容无偏差。
- **normal 层 mesh**：陆地 tile 贴图 + 水 tile 上的 `floorDrawNonLayer(tile, normal)`（陆地 floor 的 edge 泄漏到水侧——vanilla 岸线的"沙 rim"来源）。
- blit：`WATER_FRAG` 输出 `vec4(color.rgb, min(sampled.a*100.0, 1.0))`（L711，原版逐字）——FBO 中 α≥1% 的像素全部变**不透明**。

### 候选逐项判定

| 候选 | 判定 | 证据 |
|---|---|---|
| (a) 边缘 tile 用半透明水贴图未混合、背景黑透出 | **不成立（表述不确）**：混合一直开着；但"半透明 edge 片 + 黑 FBO 底 + α增益"确是黑块的材料来源（见根因#1） | drawSegments L620 blend 常开；水主贴图 α=255 全不透明（实测）；黑块只出现在 `-edge` 泄漏片足迹上 |
| (b) blendFunc 全局状态被水体 FBO 路径污染后未恢复 | **不成立** | drawSegments L620 与 SurfaceShaderFx.apply L1040 都设 `blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)`，与 batch flush 默认（batch.ts L636-637 / blend() L420-425）**逐字节相同**；Java 的 underwaterBlend（FloorRenderer.java L65-68）端口根本未实现，不可能污染 |
| (c) edge/foam 贴图缺失 fallback 画纯黑 | **不成立** | 59 个 `-edge`（含水系 7 个）都在 aatls 中（逐字节解析）；`floorEdgeGrid` L1535-1548 缺失时返回 null → **跳过不画**，从不画黑；端口没有 Java FloorRenderBatch L415-418 的 env-error 替换（且端口按页分组，永不触发） |
| (d) 法线/UV 边缘采样越界 clamp 变黑 | **不成立** | water.frag 无 u_noise（`usesNoise` L986-989，注释明言"water does not"）；黑块呈 tile 对齐的三角渐变（模板 α 分布），非采样噪点；同一批 quad 在正确层序下渲染为 0 黑像素 |
| (e) FloorRenderer 端口未实现，交界 tile 用边界色填暗色 | **不成立** | FloorRendererImpl 完整移植（chunk 缓存/三分支/脏块/视野裁剪全在 L1592-1941）；黑块 quad 是真实 `shallow-water-edge` 区域；全代码无"边界色填充" |

### 根因#1（首位，成立）：层绘制顺序未排序 → 液体 blit 盖在 normal 层之后

**代码差异（决定性）：**
- Java `FloorRenderer.drawFloor`（FloorRenderer.java L166-171）：`drawnLayerSet` 迭代收集后 **`drawnLayers.sort()`** —— 恒按 CacheLayer id 升序（water=0 … normal=7）绘制，水层永远先画，被随后的 normal 层陆地贴图**盖住**泄漏楔形。
- JS `FloorRendererImpl.drawFloor`（blockrenderer.ts L1803-1821）：`drawnLayers` 按 **chunk 扫描发现顺序** push（外层 x 内层 y，内层虽按 `LAYER_DRAW_ORDER`，但只要**首个可见 chunk 是纯陆地 chunk**（无液体层 mesh），normal 先入列；后面 chunk 发现 water 才 append）→ `drawnLayers = [normal, water]` → 液体 FBO blit 画在 normal 层**之后**。

**机理链**（每环都有实证）：
1. 液体层 mesh 含画在**岸侧陆地 tile** 上的 `shallow-water-edge` 泄漏片（α≈0.02..0.93，RGB=α·水色叠黑 FBO 底）——headless 探针 117 个 quad 实测。
2. blit 的 `min(sampled.a*100, 1)`（WATER_FRAG L711）把这些像素全部变**不透明近黑**。
3. Java 顺序下该楔形随后被 normal 层陆地贴图覆盖（不可见）；**端口倒序后楔形画在陆地贴图之上** → 黑块；同时水侧岸线的陆地 edge rim 也被不透明 blit 盖掉 → 水侧硬边。

**headless 复现（本任务实测，未启动浏览器）：**
- 探针 `/tmp/w25/a4/probe1.ts`（bun 跑移植代码本体：真实 aatls 图集 + 60×32 合成世界 + `floor.reload()` + 逐字复刻 drawFloor 收集循环）：输出 **`drawnLayers (port collection order) = normal -> water`，INVERTED=YES**。
- 用导出的真实 mesh quad（`/tmp/w25/a4/quads.json`）+ 真实图集页像素在 Python 光栅化两种层序：
  - A（端口倒序 normal→blit）：岸侧陆地 tile **228 个黑像素**（tile 对齐楔形，最强 rgb≈(0.09,0.09,0.09)）；
  - B（Java 顺序 blit→normal）：**0 个黑像素**（干净岸线）。
  - 对比图 `w25a4-order-compare.png`；FBO 单独渲染 `render-fbo-waterlayer.png`。

**截图取证（W24 遗留证据复核，纯像素分析）：**
- `agent-ctx/W24-6-06/07-caldera-water-staticfog-off.png`（迷雾已关，排除 staticFog 干扰）：水陆交界**陆地侧** tile 内三角黑楔，梯度 RGB (16,16,21)→(6,6,7)（微蓝灰 = 水色×α 叠黑底），沿对角湖岸成链、tile 对齐；水侧岸线无沙 rim（硬边）——两者都是"blit 后画"的双指纹。与 W24-6 报告"未复现"不矛盾：该矩阵的相机视野内首个 chunk 恰含水面（顺序碰巧正确）；**本 bug 是相机/视野位置依赖的**（视野左/下缘为纯陆地时必现）。

### 根因排序（可能性 × 证据强度）

1. **【首位·已证实】drawnLayers 未按层 id 排序**（blockrenderer.ts L1803-1821 缺 Java FloorRenderer.java L171 的 sort）——代码差异 + headless 复现 + 截图取证三重证据。波及所有 ShaderLayer（水/泥/焦油/熔渣/低温液/arkycite/space）。
2. 【次要·同根因表现面】`min(a*100,1)` α增益本身是原版行为（不是 bug），只在层序倒置时才显形；无需单独处理。
3. 【已排除】(a)-(e) 全部候选（见上表）。

## 4. 修复方案草案（不实施）

**改动点：唯一文件 `src/game/mindustry/graphics/blockrenderer.ts`，唯一函数 `FloorRendererImpl.drawFloor()`（L1795-1836）。**

在收集循环（L1806-1821）之后、绘制循环（L1830）之前，把 `drawnLayers` 按 Java CacheLayer.all 顺序（本端口即 `LAYER_DRAW_ORDER` L324-327 编码的顺序）重排，等价于 Java 的 `drawnLayers.sort()`：

```ts
// Java FloorRenderer.drawFloor L166-171: drawnLayerSet → drawnLayers.sort() —
// layers ALWAYS draw in CacheLayer id order (water…normal) regardless of
// which visible chunk first contributed each layer. Without this, a land-only
// first chunk puts `normal` before `water`, so the liquid ShaderLayer FBO blit
// (min(a*100,1) alpha boost) paints the drawNonLayer shore-bleed wedges OVER
// the land sprites → black blocks at water-land edges.
const ordered: CacheLayer[] = [];
for (const layer of LAYER_DRAW_ORDER) if (seen.has(layer)) ordered.push(layer);
// (replace the subsequent use of drawnLayers with ordered)
```

要点：
- **必须按 LAYER_DRAW_ORDER（Java 顺序：tar 先于 cryofluid）排**，不能按端口 enum 数值排（端口 enum 把 cryofluid=2/tar=3 互换过，L322-327 注释已说明）；用上面的 filter 写法天然正确。
- `seen`/成员不变，仅顺序变化；walls 不参与（本来就不在 drawFloor）。
- 备选实现：收集处直接不 push，最后 `drawnLayers = LAYER_DRAW_ORDER.filter(l => seen.has(l))`。
- 无需动 `WATER_FRAG`/`floorDrawNonLayer`/EffectBuffer——mesh 内容与 shader 均 1:1 正确。

**验收（给实现代理）：**
1. headless：重跑 `/tmp/w25/a4/probe1.ts`（脚本+tsconfig 已备好，`bun /tmp/w25/a4/probe1.ts`），期望输出 `drawnLayers = water -> normal`、`INVERTED=NO`；再跑其 quads.json 光栅化对比（A/B 均应为 0 岸侧黑像素）。
2. 浏览器（后续代理）：caldera/湖图，把相机平移到**视野左/下缘为纯陆地**的位置（复现条件），确认岸侧黑楔消失、水侧出现沙/石 rim；再验证 tar/slag 湖（erekir）同样干净。
3. 回归：animatedwater 开/关两路径（直绘路径同受层序影响，修复后两者一致）。

## 5. 工件清单（/tmp/w25/a4/）

- `probe1.ts` + `tsconfig.json` —— headless 复现探针（跑移植代码本体，断言层序）
- `quads.json` —— 合成世界 water/normal 两层 mesh 全量 quad（真实 UV/页/名称）
- `render-A-port-inverted.png` / `render-B-java-sorted.png` / `render-fbo-waterlayer.png` —— 两种层序的光栅化
- `w25a4-order-compare.png` —— A/B 并排对比（岸区 4× 放大）
- `w25a4-caldera-evidence.png` —— W24-6-06 截图的黑楔证据区放大
