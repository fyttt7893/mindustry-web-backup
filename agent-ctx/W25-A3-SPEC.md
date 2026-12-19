# W25-A3-SPEC — Java v160.8 水体（水陆交界）边缘渲染算法权威规格

> 任务 W25-A3（Issue 2 水渲染黑块）。本文由静态源码查证产出（未启动浏览器）。
> Java 参考树：`/home/z/mindustry-ref/Mindustry-160.8`。所有行号 = v160.8。
> JS 对照树：`/home/z/my-project/src/game`（只读，未改动任何代码）。

---

## 0. 速览（最重要的事实）

1. **v160.8 没有 `graphics/WaterRenderer.java`。** 水面 = `FloorRenderer` 的
   **CacheLayer 分层 chunk mesh** + `CacheLayer.ShaderLayer`（把整层液体 mesh 先画进
   `renderer.effectBuffer` FBO，再用 `Shaders.water` 全屏 blit 回屏幕）。
   任务书所指 "WaterRenderer.java 全文精读" 以 `FloorRenderer.java` + `CacheLayer.java`
   + `Shaders.java(SurfaceShader)` + `assets/shaders/water.frag` 替代完成。
2. **水面本体贴图（shallow-water/deep-water 等 32×32）是全不透明（α=255）的单 sprite**，
   无 variants；"半透明感" 完全不来自 sprite，而来自水 shader 的色调与波光噪声。
3. **水陆交界的可见渐变（海岸线）不是水的属性，而是 Floor 边缘系统**：陆地 floor 的
   `<name>-edge`（96×96，3×3 格）在**normal 层**被画到**水 tile** 上（部分 alpha，直接
   alpha-blend 在已 blit 的水面之上）。**没有 edge foam / 白色泡沫线**——v160.8 无此机制。
4. **水面 alpha 唯一公式**（water.frag L36）：`αout = min(αtex × 100, 1)` —— FBO 中任何
   α ≥ 0.01 的像素都会被推成**不透明**。液体层 mesh 里所有部分透明的 spill（画在陆地
   tile 上的 water-edge 格）blit 后全部变为不透明水色块，靠后续 normal 层陆地 sprite 覆盖。
5. **JS 端发现的确定性算法缺陷**：edge 3×3 格子**索引转置**（见 §8.2）——水陆交界渐变
   方向旋转 90°、角格镜像；结合 (4) 的 α×100 饱和，浅水↔深水交界的错误渐变格 blit 后
   变成**不透明深水色（暗蓝近黑）条带**，与"水边缘黑块"症状高度吻合。

---

## 1. 总渲染管线（帧内顺序）

`core/Renderer.java`（`src/mindustry/core/Renderer.java`）：

- L41 `public FrameBuffer effectBuffer = new FrameBuffer();`
- L168 `animateWater = settings.getBool("animatedwater")`（默认 true，
  `SettingsMenuDialog.java` L529 `graphics.checkPref("animatedwater", true)`）。
- L317-318 `if(animateWater || animateShields) effectBuffer.resize(graphics.getWidth(), graphics.getHeight());`（每帧按屏幕大小重建）。
- L336 `Draw.draw(Layer.floor, blocks.floor::drawFloor);` ← **地板（含水）入口**
- L339-340 `blocks.floor.beginDraw(); blocks.floor.drawLayer(CacheLayer.walls);` ← 墙层
- L388 `Draw.draw(Layer.darkness, blocks::drawDarkness);`（在单位/方块之后）
- 之后 Layer.fogOfWar(155) 静态/动态迷雾（W24 已定性，非本轮范围）。

`FloorRenderer.drawFloor()`（graphics/FloorRenderer.java L118-180）：
1. 计算视野内 chunk 范围（`pad = tilesize/2`，L129；`chunkunits = 30×8`）。
2. 对可见 chunk：若 dirty 先 recache（`cacheChunk` L264-298）；收集**实际用到的层**。
3. `drawnLayers` 按 **CacheLayer id 升序**逐层 `drawLayer`（L173-177）。

`CacheLayer.init()`（graphics/CacheLayer.java L61-73）注册顺序 = 绘制顺序：

| id | 层 | 类型 | shader |
|----|----|------|--------|
| 0 | water | ShaderLayer(liquid) | Shaders.water → water.frag |
| 1 | mud | ShaderLayer(liquid) | mud.frag |
| 2 | tar | ShaderLayer(liquid) | tar.frag |
| 3 | slag | ShaderLayer(liquid) | slag.frag |
| 4 | arkycite | ShaderLayer(liquid) | arkycite.frag |
| 5 | cryofluid | ShaderLayer(liquid) | cryofluid.frag |
| 6 | space | ShaderLayer(liquid=false) | space.frag |
| 7 | normal | 普通 | （cache shader 直绘） |
| 8 | walls | 普通 | （cache shader 直绘） |

**所有液体层（含 water）先于 normal 层绘制**；normal 又先于 walls。

`CacheLayer.ShaderLayer`（CacheLayer.java L85-113）：
```java
begin(): if(!renderer.animateWater) return;                 // L99
         renderer.effectBuffer.begin(Color.clear);          // L101 ← FBO 清成 透明黑 (0,0,0,0)
         renderer.blocks.floor.beginDraw();                 // L102 绑 cache shader
end():   if(!renderer.animateWater) return;
         renderer.effectBuffer.end();                       // L109 切回屏幕
         renderer.effectBuffer.blit(shader);                // L110 ★全屏 blit（water.frag）
         renderer.blocks.floor.beginDraw();                 // L111
```
`animateWater=false` 时 begin/end 均直接 return —— 液体层 mesh **直绘屏幕**（无 FBO、无波光）。

## 2. chunk mesh 缓存（每层每 chunk 一份 mesh）

`FloorRenderer.cacheChunkLayer`（L300-344）对 chunk 内 30×30 tile 逐个判定（L320-326）：

```java
if(tile.block().cacheLayer == layer && layer == CacheLayer.walls && !(darkened && data>=5))
    tile.block().drawBase(tile);                       // 墙层：墙
else if(floor.cacheLayer == layer && (isAccessible || block.cacheLayer != walls || !fillsTile))
    floor.drawBase(tile);                              // 本层地板：主 sprite+边缘+overlay
else if(floor.cacheLayer != layer && layer != CacheLayer.walls)
    floor.drawNonLayer(tile, layer);                   // ★跨层边缘渗透（水陆交界核心）
```

- `cacheChunk`（L264-298）扫描范围带 **±1 tile 边框**（`cx*30-1 … (cx+1)*30+1`）只用于判定
  哪些层被使用；mesh 本体只含 30×30。
- `FloorRenderBatch.draw`（L412-504）：walls 层 `growSprites=true` 时每 sprite 外扩
  `grow=0.04` 世界单位（L425-431）防缝；**非 env 页贴图一律替换为 error sprite**（L414-418）。
- `beginDraw`（L186-201）：绑自写 shader（顶点色 α×255/254 校正 L83），
  `u_projectionViewMatrix = camera.mat.translate(-packPad,-packPad).scale(packW,packH)`
  （坐标归一化，packPad=tilesize*8=64，L42/L195）；只绑 `grass1` 所在的环境贴图页。
- 每层每 chunk 一个 `ChunkMesh`，渲染 `mesh.render(shader, Gl.triangles, 0, max*6/4)`（L239）。
- 水下物件专用混合（L63-68）：`underwaterBlend = (srcα, 1-srcα, dstα, 1-srcα)`
  （"像素 α 不超过其所在表面 α"），`drawLayer` 里 liquid 层后跑 `underwaterDraw` 队列（L244-259）。

## 3. Floor 边缘系统（Floor.java，world/blocks/environment/Floor.java）

字段：`edge="stone"`(L26 旁注 fallback)、`blendGroup=this`(L62)、`blendId`(L82)、
`drawEdgeIn/drawEdgeOut=true`(L92-93)、`overlayAlpha=0.65`(L54)、`isLiquid`(L52)。

`load()`（L122-184）：
- `tsize = tilesize / Draw.scl` = 8/0.25 = **32px**（环境 sprite 是 4× 分辨率）。
- L170-181：`Core.atlas.has(name+"-edge")` → `find(name+"-edge").split(tsize,tsize)` 得
  **3×3 grid**；否则 `edges = null`（该 floor 不参与边缘）。

`init()`（L186-212）：`blendId = blendGroup.id`（L190）。

`createIcons`（L225-246，打包期生成 edge 素材）：`result = edge-stencil(96×96) 的 RGBA
× 本 floor 主 sprite 的 RGBA`（`Color.muli`，L240-241），add 到 environment 页为
`name+"-edge"`。**即：每个 floor 的 -edge = 白色 stencil 的 α 形状 × 自身颜色。**
（源图 `assets-raw/sprites/blocks/environment/edge-stencil.png`，RGB 全白、α 即形状。）

`drawBase`（L248-262）：
```java
drawMain(tile);                                  // 主 sprite
if(drawEdgeIn) drawEdges(tile);                  // 同层邻居边缘
drawOverlay(tile);                               // overlay 地板
if(tile.overlay()!=air && tile.floor()==this && isLiquid){
    Draw.alpha(1f - overlayAlpha);               // = 0.35
    drawMain(tile);  Draw.color();               // 液体 tile 有 overlay 时重画一层
}
```

`drawMain`（L264-290）：variants>0 → `variantRegions[randomSeed(pos)]`；=0 → 单 sprite；
结尾 `Draw.alpha(1f)`（L289）。SteamVent/autotile 分支另见源码（与水无关）。

`drawEdges`（L363-386，本层内的边缘判定）：
```java
CacheLayer realCache = tile.floor().cacheLayer;
for(i in 0..7){ other = tile.nearby(Geometry.d8[i]);
    ob = (this==tile.floor() || other.overlay()==air ? other.floor() : other.overlay());
    if(ob.drawEdgeOut && doEdge(tile,other,ob)
       && other.floor().cacheLayer == realCache      // ★只考虑同 cacheLayer 的邻居
       && ob.edges(x,y) != null){
        blenders.add(ob); dirs[i]=ob.id; } }
drawBlended(tile, true);
```
`doEdge`（L425-428）：`other.realBlendId(otherTile) > realBlendId(tile) || edges(x,y)==null`
——**blendId（=内容注册 id）大者把边缘画到 blendId 小者 tile 上**；自己无 edge 时无差别接受。
`realBlendId`（L409-414）：液体 floor 且 overlay 非空且非 OreBlock → 返回
`-((overlayBlendId) | (floorBlendId<<15))`（负数 = 恒最小 → 邻居全画它上面）。

`drawBlended`（L388-407）：
```java
blenders.sort(a -> a.id + (tile.floor()!=this && a==tile.floor() ? 99999 : 0)); // 真地板优先
for(block in blenders) for(i in 0..7)
    if(ob==block && (!checkId || dirs[i]==block.id)){
        TextureRegion region = block.edge(tile.x, tile.y, 1 - point.x, 1 - point.y);
        Draw.rect(region, tile.worldx(), tile.worldy());   // ★整 tile 大小的渐变格
    }
```
**`edge(x,y,rx,ry) = edges(x,y)[rx][2 - ry]`（L421-423）。** arc `TextureRegion.split`
返回 **[col][row]**（row 0 = 图像顶行；由 StaticWall.java L61 `split[x%2][1-y%2]` 与
Floor.java L268 `[x][h-1-y]` 两处调用约定交叉验证）。因此对邻居方向 (dx,dy)：
> **Java 取的格子 = 图像 (col = 1-dx, row = 1+dy)。**
> 东邻(1,0)→(col0,row1)=左中格；西邻(-1,0)→(col2,row1)=右中格；北邻(0,1)→(col1,row2)=下中格；
> 南邻(0,-1)→(col1,row0)=上中格；角邻→对应角格。中心格(1,1)不透明但永远取不到。

`drawNonLayer`（L343-361，**跨层渗透**，水陆交界的关键路径）：
```java
for(i in 0..7){ other = nearby;
    if(other.floor().drawEdgeOut && other.floor().cacheLayer == layer   // ★邻层==当前缓存层
       && other.floor().edges(x,y) != null){
        blenders.add(other.floor()); dirs[i]=other.floorID(); } }
drawBlended(tile, false);   // checkId=false → 不比 blendId，邻层地板直接画上来
```

### edge-stencil.png 形状（96×96 实测）
- 中心格(1,1)：几乎不透明（均值 α=253.5）。
- 四条边中格：单向线性渐变——左中格 α 从 0(外)→255(贴中心)；右中格 241→0；
  上中格 0→174(向下增强)；下中格 249→0(向下减弱)。均值 37-49。
- 四角格：均值 α 仅 6-8（圆角效果）。
- 即：每个 `-edge` 格子 = "贴邻侧不透明、向外 ~24px 内衰减到 0" 的渐变。

## 4. ShallowLiquid（sand-water 等过渡地砖）

`world/blocks/environment/ShallowLiquid.java`：
- `liquidOpacity = 0.35`（L15）；`set(liquid, floor)`（L21-31）：`cacheLayer =
  liquidBase.cacheLayer`（= water）、`variants = floorBase.variants`、isLiquid、shallow。
- `createIcons`（L34-55）：**预烘焙** `sand-water1..3` = 沙变体 sprite 上以
  `α=0.35×255` 叠水色（`Pixmap.blend((overlayRGB|89), floor)`）→ 成品**全不透明**。
- Blocks.java：L272-284 定义 + L411-413 `set(...)`：darksandTaintedWater(taintedWater,darksand)、
  sandWater(water,sand)、darksandWater(water,darksand)。

## 5. 水陆交界 tile 的最终像素（精确分层）

设 tile W = water（CacheLayer.water），tile L = 陆地 floor（CacheLayer.normal），W、L 相邻。
`animateWater=true`（默认）时，一帧内的构成（自下而上）：

**① water 层（id 0，进 FBO 后 blit）：**
- tile W：`Floor.drawBase` → drawMain 画 `shallow-water`（32×32，α=255 不透明水蓝
  88,106,184）；drawEdges 只看 cacheLayer==water 的邻居（如深水邻 → deep-water-edge 格，
  画在 W 上，进 FBO）。
- tile L：`floor.drawNonLayer(L, water)` → **water-edge 对应方向格画在 L 上**
  （水色渐变、部分 α，进 FBO）。
- FBO blit（water.frag）：水 tile 与一切 α≥0.01 的格子全部变为**不透明**（含画在 L 上的
  spill → 不透明水色块）；波光：`rgb×(0.9,0.9,1)` + `tester<7 时 ×1.2` + 水平 UV 扰动。

**② normal 层（id 7，直绘屏幕，标准 alpha blend）：**
- tile L：`Floor.drawBase` → 沙主 sprite（不透明）+ 同层陆陆边缘 → **① 画在 L 上的
  不透明水色 spill 被 L 的主 sprite 完全覆盖**（Java 语义下该 spill 实际不可见，
  仅在"normal 层不画该 tile"（如 fillsTile 墙下且不可达）时才会露出来）。
- tile W：`drawNonLayer(W, normal)` → **land floor 的 `-edge` 格画在 W 上**
  （沙色渐变、部分 α，直接叠在已 blit 的水面上）→ **这就是用户看到的海岸线渐变。**

**③ walls 层（id 8）**：墙/悬崖覆盖。

**④ 之后**：decal(10)→puddle(19)→shadow(29)→blocks(30)→…→darkness(80)→fog(155)。

**`animateWater=false`**：water 层 mesh 直绘（无 FBO/water.frag），无 α×100 饱和——
L 上的 spill 以原 α 直接混在屏幕上，随后仍被 ② 的 L 主 sprite 覆盖；W 面无波光。

> 结论：**水陆交界 tile（水侧）的最终像素 = 不透明水色（①blit）+ 陆地 floor edge 格
> 的部分 α 渐变（②normal 层直绘）；无 foam、无折射/反射（v160.8 无 reflection/refraction）、
> 无法线贴图（water.frag 只做正弦波光）；法线/反射类机制不存在于该版本。**

## 6. 素材与常量清单（JS 复刻所需）

贴图（打包期生成，`Floor.createIcons` L233-245；stencil=白色 edge-stencil.png）：
- `<floor>-edge` 96×96（3×3×32px）：`shallow-water-edge`、`deep-water-edge`、
  `tainted-water-edge`、`deep-tainted-water-edge`、`sand-floor-edge`、`darksand-edge`、
  `stone-edge`、`grass-edge` 等（JS 端 aatls 已含，见 §8.4）。
- 水体主 sprite：`shallow-water` / `deep-water` / `tainted-water` / `deep-tainted-water`
  32×32（variants=0，全不透明）；过渡地砖 `sand-water1..3`、`darksand-water1..3`、
  `darksand-tainted-water1..3`（预烘焙不透明）。
- ore 边缘另用 `edge`（32×32，OreBlock 体系，非水）。

常量：
- chunksize=30；maxSprites=30×30×9；packPad=tilesize×8=64；view pad=tilesize/2=4；
  walls grow=0.04；tsize=32（tilesize/Draw.scl，Draw.scl=0.25）。
- CacheLayer id 顺序：water0 mud1 tar2 slag3 arkycite4 cryofluid5 space6 normal7 walls8。
- overlayAlpha=0.65；ShallowLiquid liquidOpacity=0.35。
- water.frag：`mscl=40.0`、`mth=7.0`、波光增益 1.2、色调 (0.9,0.9,1)，
  **αout = min(αtex×100, 1)**；水平 UV 扰动幅度 `sin(stime/3+coords.y/0.75)·(1/u_resolution.x)`。
- SurfaceShader.apply（Shaders.java L356-372）：`u_campos = 相机左下角(世界坐标)`、
  `u_resolution = 相机宽高(世界单位)`、`u_time = Time.time`；water 无 u_noise。
- blendId 方向：内容注册序 water≈6 < sand≈15 → 陆地 floor 的 edge 画上水 tile（同层内
  doEdge 结果一致；跨层 drawNonLayer 不比 id）。

## 7. 边界采样 / UV 偏移细节记录（任务书要求）

- water.frag L22：采样时 `c.x + sin(stime/3 + coords.y/0.75)·v.x`（v=1/u_resolution，
  世界单位）→ 水平 UV 微扰（≈1% 屏宽）；CLAMP wrap 下边界无外溢。
- water.frag L16-18：`coords = c/(1/u_resolution) + u_campos` —— 屏幕像素 → 世界坐标。
- FloorRenderer 视野范围外扩 pad=tilesize/2（L129-135）；chunk 缓存扫描带 ±1 tile 边框
  （L267-268）用于 used 层判定。
- FloorRenderBatch 坐标打包 `(x+packPad)/packWidth`（L506-508）+ shader 顶点 α×255/254（L83）
  —— JS 端以世界坐标直存顶点等效替代（已核对）。
- `beginDraw` 仅绑环境贴图页（L198）；跨页 region 替换为 error（L414-418）。

## 8. JS 端现状对照（只读查证结论）

### 8.1 对应文件与关键行号
- **`src/game/mindustry/graphics/blockrenderer.ts`**（FloorRendererImpl L1592-1941）：
  - `reload` L1620-1649、`cacheChunkLayer` L1730-1768（三分支 L1744-1754 与 Java 一致）、
    `drawFloor` L1795-1836（层序=Java）、`liquidFxFor` L1839-1873、`beginLiquidLayer`
    L1876-1882（effectBuffer.resize(drawingBufferW/H)）、`endLiquidLayer` L1885-1890、
    `drawLayerRange` L1901-1918、`viewRange` L1771-1782。
  - `WATER_FRAG` L675-712 = water.frag **逐字**（含 mscl/mth/α×100）；`SS_VERT` L659-669；
    MUD/TAR/SLAG/ARKYCITE/CRYOFLUID/SPACE 各 frag L714-928 逐字。
  - `SurfaceShaderFx` L931-1045：apply L1003-1044（u_campos=相机左下 L1019、
    u_resolution=相机宽高 L1021、blit 混合态 L1037-1040）。
  - `EffectBuffer` L1049-1107：begin 清 `clearColor(0,0,0,0)` L1084-1085 ✔=Color.clear；
    end L1089-1096。
  - `floorDrawMain` L1171-1211、`floorDrawBase` L1347-1358（含 overlay α=1-0.65 重画）、
    `floorDrawEdges` L1229-1275、`floorDrawNonLayer` L1277-1312、`floorEdgeGrid` L1535-1549
    （`<blendGroup.name>-edge` 3×3 split）、`splitGridUV` L1554-1575（**[row][col]**，
    row0=图顶）、`LAYER_DRAW_ORDER` L324-327（恢复 Java 层序）。
  - `MeshRecorder.rect` L426-467（grow 仅 walls L1736）；`StaticMeshRenderer.drawSegments`
    L606-630（blendFuncSeparate 同 SpriteBatch.flush）。
- `renderer.ts`：clearColor 黑 L151；Draw.scl=0.25 L257-259；draw 顺序 L746 起
  （blocks.draw(false) → floor 在其内）。
- `content/blocks.ts` L773-847：水体 floor 定义与 Java 逐项一致
  （cacheLayer/isLiquid/variants=0/supportsOverlay）。
- `graphics/floorrenderer.ts`：autotile（metal-tiles）移植，与水边缘无关。
- `ui/menubg.ts` L65-71 头注 + L551-552：**正确的** edge 索引
  `edges[1 + d8y[i]][1 - d8x[i]]`（W4-a 修复并文档化）。

### 8.2 ★ 已确认的算法差异（边缘处理）
1. **edge 3×3 格子索引转置（真实缺陷）**：`floorDrawEdges` L1266-1271 与
   `floorDrawNonLayer` L1304-1308 取 `edges[rx]![2 - ry]!`（= `grid[1-dx][1+dy]`，
   row=1-dx / col=1+dy）；Java 真实语义（§3）= `grid[1+dy][1-dx]`（row=1+dy / col=1-dx）。
   **两者互为转置** → 东西邻取得竖向渐变格、南北邻取得横向格、角格对角镜像。
   menubg.ts L69-71 明文记载该转置"画成竖条而非横条，使 floor blending look torn/absent"
   （W4-a 在 menubg 修复；W9/W12 重写 blockrenderer 时以"逐字 Java 下标"带回）。
2. underwaterDraw / underwaterBlend 未移植（Java FloorRenderer L63-68/L244-259；
   JS 无 underwater 勾子）——水下物件（海草等）α 钳制缺失，非黑块源。
3. FloorRenderBatch 的"非环境页→error sprite"替换在 JS 无对应（JS 按 texture 分 segment，
   等效；aatls 核对环境页无缺名）。
4. arc `FrameBuffer.blit` 的混合态无法静态核验（无 arc 源码树）；JS 按
   SpriteBatch.flush 态（blend on + blendFuncSeparate）实现，对 water 而言
   α=min(a×100,1) 饱和后 blending on/off 结果一致（a<0.01 像素不可见）——影响可忽略。
5. JS EffectBuffer 尺寸=drawingBufferWidth/Height（=Java graphics W/H）✔。

### 8.3 贴图事实（已解析 JS atlas 核对）
`public/assets/sprites/sprites.aatls`（4 页）：环境页 sprites2.png 含
`shallow-water-edge(393,955,96×96)`、`sand-floor-edge(99,661)`、`deep-water-edge(997,1853)`、
`tainted-water-edge(1095,1657)`、`stone-edge/grass-edge/darksand-edge`、`edge/edge-stencil`
及 `sand-water1-3`、`darksand-water1-3`、`darksand-tainted-water1-3`。像素抽样：
`shallow-water-edge` 左中格 α 阶 0,0,0,0,0,4,46,192（与 Java stencil 完全同形）、
中心格 (88,106,184,255)——**贴图本身正确，非黑**。

### 8.4 黑块机制候选（按可能性排序，供下一波浏览器验证）
1. **edge 转置（§8.2.1）**——确定的代码级缺陷：水陆交界渐变方向错 90°/角镜像
   → 海岸线"撕裂/错位"；**浅水↔深水交界**的 deep-water-edge 错格进入 water 层 FBO，
   blit 时 `α×100` 饱和成**不透明深水色(77,92,164)竖条**贴在浅水 tile 上（暗场景/
   低亮度下近黑）；normal 层陆地 edge 错格以部分 α 竖条叠在水面。与"水陆交界黑块"
   症状吻合度最高的可修缺陷。
2. staticFog 屏幕边缘黑区（W24-6 定性：Java 一致的行为，非缺陷）——用户在视野边缘/
   小地图看到的"水边黑块"可能仍是它（与 1 不互斥）。
3. 低概率：atlas region 缺失 → `floorDrawMain` 跳过 quad → tile 只剩 water 层深水色
   （近黑）——本轮 aatls 核对无缺失；effectBuffer 对话框期间残留（W24 遗留项）；
   underwaterBlend 缺失（非黑）。

## 9. 建议修复（下一波执行，本轮未改代码）
1. `blockrenderer.ts` 两处索引改为 menubg.ts 同款：
   `edges[1 + d8y[i]]![1 - d8x[i]]!`（floorDrawEdges L1270、floorDrawNonLayer L1307；
   删除 rx/ry 中间变量或重命名）。同时修正两函数头注释里"Java edge(x,y,1-px,1-py)"
   的转置误读，引用 menubg.ts L65-71 的 ground truth。
2. 验证（浏览器）：caldera/archipelago 水陆交界 + 浅深水交界，animateWater 开/关
   两路径截图对比；确认竖条带消失、渐变方向与 Java 参考图一致。
3. 可选补齐：underwaterDraw/underwaterBlend（FloorRenderer L63-68/L244-259）。

---
*查证人：W25-A3（子代理）。全程未启动浏览器；未修改任何项目代码。*
