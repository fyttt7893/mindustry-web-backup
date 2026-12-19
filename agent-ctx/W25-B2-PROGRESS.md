# W25-B2 进度（Issue 2 水体边缘黑块 — 修复实现）

状态：**进行中** — 根因复核完成，准备实施修复。

## 1. 根因复核（已完成，双根因均属实）

### 根因 A — drawFloor 层序（确认）
- JS `FloorRendererImpl.drawFloor()`（blockrenderer.ts **L1795-1836**）：收集循环 L1806-1821 按
  chunk 扫描顺序 push `drawnLayers`（无排序）。首个可见 chunk 为纯陆地时 `normal` 先入列 →
  `[normal, water]` 倒序 → 液体 FBO blit 画在 normal 层之后。
- Java `FloorRenderer.drawFloor`（FloorRenderer.java **L139-140** 清空、**L166-169** IntSet→drawnLayers、
  **L171 `drawnLayers.sort()`**、L175-177 按 `CacheLayer.all[i]` id 升序绘制）。
- Java `CacheLayer.init()`（CacheLayer.java **L61-73**）addLast 顺序 = id 0-8：
  water, mud, tar, slag, arkycite, cryofluid, space, normal, walls。
  JS `LAYER_DRAW_ORDER`（blockrenderer.ts **L324-327**）= [water, mud, tar, slag, arkycite,
  cryofluid, space, normal] — 与 Java id 0-7 逐项一致（walls 被 drawFloor 过滤，对应 Java L159
  `i != CacheLayer.walls.id`）。
- 端口 enum（world/block.ts L213-216）数值顺序 cryofluid=2/tar=3 与 Java 互换 → 不能按 enum 数值排。

### 根因 B — edge 3×3 格子索引转置（确认）
- JS `floorDrawEdges`（**L1229-1275**）L1268-1270 与 `floorDrawNonLayer`（**L1277-1312**）L1305-1307：
  `rx = 1-d8x[i]; ry = 1-d8y[i]; cell = edges[rx]![2-ry]!` → grid[row=1-dx][col=1+dy]（转置）。
- JS `splitGridUV`（**L1554-1575**）产出 [row][col]，row 0=图顶（uvOf vTop=max v=图顶；与 menubg
  splitGrid `py0=(1-v2)*h` 及 QuadBuffer corner(y+h)→vTop 同一约定，menubg 视觉验证过）。
- Java `Floor.edge`（Floor.java **L421-423**）：`edges[rx][2-ry]`，arc split 返回 **[col][row]**
  （交叉验证：Floor.java L268 `regions[x][h-1-y]`、StaticWall.java L61 `split[x%2][1-y%2]`）。
  rx=1-dx、ry=1-dy 时 Java 真语义 = 图像(col=1-dx, row=1+dy) → JS [row][col] 网格 = `edges[1+dy][1-dx]`。
- menubg.ts **L65-71 / L548-552**（W4-a 修复+文档化）即该范式：`edges[1+d8y[i]]![1-d8x[i]]!`。
- d8 数组两文件完全一致（blockrenderer L173-174 = menubg L149-150 = Java Geometry.d8）。

### 波及面外发现（不在本任务范围，仅记录）
- blockrenderer.ts **L1399** StaticWall `-large` 2×2 split 取 `split[tile.x%2][1-tile.y%2]` —
  同类字面转置（Java 真语义在 [row][col] 网格应为 `split[1-y%2][x%2]`）。与水边缘无关（静态墙装饰，
  50% 随机门控掩盖），不改动，留待后续波次处置。

## 2. 实施计划
- [x] 根因复核
- [ ] 修复 A：drawFloor 收集后 `LAYER_DRAW_ORDER.filter(seen)` 排序（等价 Java sort()）
- [ ] 修复 B：两处索引改 `edges[1+d8y[i]]![1-d8x[i]]!` + 修正注释
- [ ] 波及面检查（7 个 ShaderLayer + animateWater 两路径）
- [ ] 无头验证三探针（层序 / 光栅化 / 边缘方向）
- [ ] lint + typecheck
- [ ] 最终报告

临时产物目录：/tmp/w25/b2/
