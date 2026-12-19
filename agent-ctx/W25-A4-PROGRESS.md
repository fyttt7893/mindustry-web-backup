# W25-A4 进度心跳（Issue2 JS水渲染盘点）

## 会话启动
- [时间] 任务启动：纯静态定位 JS 端水体边缘黑块根因（禁浏览器/禁改src）
- 计划：1) water渲染实现 2) floor/tile渲染 3) 水陆交界绘制路径逐候选验证 4) 根因排序+修复草案

## 心跳
- [start] 已确认工作区结构，发现关键文件：mindustry/graphics/floorrenderer.ts、renderer.ts、arc/graphics/{batch,gl,shaders,texture}.ts、world/tile.ts

## 重大发现（候选根因#1）
- [证据1] blockrenderer.ts drawFloor() L1803-1821: drawnLayers 按"逐chunk发现顺序"收集（外层x内层y遍历chunk，内层按LAYER_DRAW_ORDER），**没有按layer id排序**；Java FloorRenderer.java L166-171 是 `drawnLayerSet` 迭代后 `drawnLayers.sort()`（按CacheLayer id升序=water先normal后）。
- [证据2] 当视口左下角首个chunk是纯陆地chunk（无液体层mesh）时，normal 先入列，后面的chunk发现water层后 append → drawnLayers=[normal, water] → **水体FBO blit 在normal层之后绘制**。
- [证据3] WATER_FRAG L711 `gl_FragColor = vec4(color.rgb, min(sampled.a * 100.0, 1.0))`（原版逐字）：FBO中α≥1%的像素全部变不透明。drawNonLayer把液体floor的edge片（α≈0.02-0.3，RGB=α·水色/黑底）画进液体层mesh → blit后变"不透明近黑楔形"。
- [证据4] 截图取证（W24-6-06/07-caldera-water-staticfog-off.png）: 水陆交界陆地侧tile内三角黑楔（梯度RGB(16,16,21)→(6,6,7)，微蓝灰=水色×α叠加黑底），沿对角线湖岸成链；水侧无沙质rim（硬边）——两者都是"blit画在normal层之后"的两个指纹。
- Java同款mesh内容(Floor.drawNonLayer同index数学)但water先画→被normal层陆地贴图覆盖→不可见。端口顺序倒转→黑块可见。
- 待做: headless probe 复现 drawnLayers 顺序倒转
