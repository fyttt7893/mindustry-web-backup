# W25-B2 进度（Issue 2 水体边缘黑块 — 修复实现）

状态：**已完成**（代码修复 + 4 个无头探针全部 PASS，含修复前失败对照）。

## 1. 根因复核（完成，双根因均属实）

### 根因 A — drawFloor 层序（属实）
- JS `FloorRendererImpl.drawFloor()`（修复前 L1795-1836）：收集循环按 chunk 扫描顺序 push
  `drawnLayers`，无排序 → 首个可见 chunk 为纯陆地时 `[normal, water]` 倒序。
- Java `FloorRenderer.drawFloor`：FloorRenderer.java **L166-169**（IntSet→drawnLayers）、
  **L171 `drawnLayers.sort()`**、L175-177 按 `CacheLayer.all[i]` id 升序绘制。
- Java `CacheLayer.init()`（CacheLayer.java L61-73）id 0-8：water, mud, tar, slag, arkycite,
  cryofluid, space, normal, walls；JS `LAYER_DRAW_ORDER`（blockrenderer.ts L324-327）与其 0-7
  逐项一致。端口 enum（block.ts L213-216）tar/cryofluid 互换 → 不能按数值排（已遵守）。

### 根因 B — edge 3×3 格子索引转置（属实）
- 修复前 `floorDrawEdges` L1268-1270 / `floorDrawNonLayer` L1305-1307：
  `edges[rx]![2-ry]!`（rx=1-dx, ry=1-dy）→ grid[row=1-dx][col=1+dy]（转置）。
- Java `Floor.edge`（Floor.java L421-423）= `edges[rx][2-ry]`，arc split 返回 [col][row]
  （交叉验证 Floor.java L268 / StaticWall.java L61）→ Java 真语义 = 图像(col=1-dx, row=1+dy)
  → JS [row][col] 网格 = `edges[1+dy][1-dx]`（menubg.ts L65-71/L548-552 同款）。
- JS `splitGridUV`（L1554-1575）[row][col] 且 row 0=图顶（uvOf vTop 与 menubg splitGrid、
  QuadBuffer corner(y+h)→vTop 同一约定；probe3b 像素梯度实测再验证）。

## 2. 已实施修复（blockrenderer.ts 唯一文件，+32/-9）
- **修复 A**（drawFloor，现 L1806-1859）：收集后
  `const drawnLayers = LAYER_DRAW_ORDER.filter(layer => seen.has(layer));`（L1844）——
  等价 Java sort()，任何 chunk 发现顺序下恒按 Java CacheLayer id 序绘制。
- **修复 B**（两处索引，现 L1277 / L1318）：`const cell = edges[1 + d8y[i]]![1 - d8x[i]]!;`
  + 详注 Java 依据（Floor.java L421-423、[col][row] 交叉验证、menubg ground truth）。
- 波及面：drawFloor 的同一 drawnLayers 驱动 animateWater on/off 两路径（L1852 useFx 分支）；
  索引修正适用于全部 7 个 ShaderLayer（water/mud/tar/slag/arkycite/cryofluid/space）+ normal
  的所有带 -edge 地板（floorDrawEdges 由 floorDrawBase L1361 调用、floorDrawNonLayer 由
  cacheChunkLayer L1764 调用，均为层无关路径）。
- 修复期间发现并记录（未改动，超出本任务范围）：L1410 StaticWall `-large` 2×2 split
  `split[tile.x%2][1-tile.y%2]` 疑似同类字面转置（Java 真语义应为 `split[1-y%2][x%2]`）。

## 3. 无头验证（/tmp/w25/b2/，全部 PASS，含修复前失败对照）
1. **probe1.ts**（层序，跑真实 drawFloor：运行期替换 drawLayerRange 录制层序列）：
   - 修复后：`REAL drawFloor() layer sequence = water -> normal`、`INVERTED? NO`、PASS；
   - 修复前（换入 git 47122f2~1 旧代码实测）：`normal -> water`、`INVERTED? YES - blit paints
     OVER the land`、FAIL 2 assertion(s)。
2. **probe2.py**（光栅化对比，真实 mesh quads.json + 真实图集页 PNG，1:1 复刻 FBO+blit 管线）：
   - Order A（修复前序）：岸侧陆地黑像素 **411**（最暗 max-channel 0.109）；
   - Order B（Java/修复后序）：岸侧陆地黑像素 **0**；delta=411（黑像素全部为倒序暴露的楔形）。
   - 产物：render-A-prefix-inverted.png / render-B-fixed-order.png / render-fbo-waterlayer.png /
     w25b2-order-compare.png（岸区 4× 并排）。
3. **probe3.ts**（边缘方向，8 邻接方向 + 2 组深水对）：修复后 8 方向 + 2 同层对全部
   `recorded == Java cell(1+dy,1-dx)`（E→1-0, NE→2-0, N→2-1, NW→2-2, W→1-2, SW→0-2,
   S→0-1, SE→0-0；deepwater 对 W→1-2、S→0-1）；修复前实测 FAIL 6 处（E/NE/N/W/SW/S 取转置格，
   NW/SE 为对角格转置不变——数学预期）。
4. **probe3b.py**（像素梯度方向，真实 PNG）：6 项梯度全部"不透明侧指向邻居"PASS
   （E: right 98>0；N: top 87>0；W: left 73.4>0；S: bottom 77.5>0；深水对同）。

## 4. lint / typecheck
- lint：修复提交后首次 `bun run lint`（`eslint .`）零输出通过；随后沙箱内另一并发进程清空
  node_modules/.bin（eslint 消失，exit 127，重试 3 次同结果）——环境级故障，非代码问题。
- typecheck（bunx tsc -p tsconfig.check.json）：blockrenderer.ts **0 错误**；全库 188 个错误
  全部位于并发代理正在改的脚手架文件（src/app、src/components、src/hooks、src/lib，缺
  react/prisma 等 deps）+ 2 个先前遗留（inputhandler.ts L3459、net-client.ts L724），均与本
  修改无关（本 diff 不改任何类型/导出）。

## 5. 产物清单（/tmp/w25/b2/）
probe1.ts / probe2.py / probe3.ts / probe3b.py / tsconfig.json / quads.json / edge-cells.json /
tsc-final.txt / render-{A,B,fbo}*.png / w25b2-order-compare.png / blockrenderer.fixed.ts（备份）

## 6. 待浏览器/xvfb 验收（移交后续代理）
见最终报告清单。
