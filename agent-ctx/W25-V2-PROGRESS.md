# W25-V2 PROGRESS — Issue 2（水陆交界黑楔）水边缘验收 V2→V2b→V2c 全链

- Task IDs: W25-V2 / W25-V2b（前序代理）/ **W25-V2c**（归档与最终判读，本文件）
- 时间：2026-12-19 19:54 – 21:13（V2/V2b 前序），V2c 归档判读 21:31–21:40
- 铁律遵守：未修改 src/；无 git 操作；仅读证据 + VLM 复核 + 归档 + Chrome 清理
- 测试地图：**Ancient Caldera**（Custom Game，Serpulo）；Java 参照 = Mindustry 桌面 v160.8（Xvfb :99 + xdo2.py 输入自动化）

## V2→V2b 时间线

| 阶段 | 时间 | 里程碑 | 关键产物 |
|---|---|---|---|
| V2 | 19:54–20:06 | Java 基线采集：menu→campaign→custom game→Ancient Caldera 进场，缩放/拖拽测试，4 个水边缘基线截图（water-edge-1/2/3 + deep-shallow） | java-*.png（33 张）、java.log |
| V2 | 20:07–20:08 | JS 端 boot→menu→map→进场；console dump 世界水体网格（256×256，0/1/2=陆/浅/深） | js-*.png、grid-raw/0-3.txt、watergrid.npy |
| V2 | 20:13–20:19 | 模板匹配（水 IoU + 岸带直方图组合分）4 用例 + 早期合成图 | matchfinal.json、synth/2.png（**V2 约 20:19 死亡，未归档**） |
| V2b | 20:44–20:49 | JS 端重拉起（主菜单 live check）、同世界相机重拍 JS 水边缘图、黑白楔量化 | js-live*.png、blackwedge.json |
| V2b | 20:56–21:01 | v2b-match（相机对齐+岸带计数）→ v2b-final（合成 v2b2-*，IoU 0.82-0.95） | v2b-match/-match2.json、v2b-final.json |
| V2b | 21:03–21:08 | v2b-final2：Java 相机重定位（逐格 brute-force）+ 终版合成 v2bf-*（5 张）+ S-D 边界矩形 | v2b-final2.json、v2bf-synth-*.png |
| V2b | 21:09–21:13 | 相机参数消歧（每用例 6 候选重拍）+ 终版 JS 基准图 | v2b-disambig.json、cand-*.png（24 张）、js-water-edge-1/2/3 + js-deep-shallow（21:10–21:13 终版） |
| V2c | 21:31–21:40 | VLM 复核 9 图（5 v2bf 合成 + v2b2-edge3 + java/js/cand 全屏）+ 像素级条带/近黑定量复核 + 归档 150 文件 + Chrome 清零 | v2c-vlm-*.json（9 张）、本文件 |

## 判定数据摘要

### 1. 黑白楔量化（blackwedge.json，岸带=水界向陆 3–24px）
| 用例 | Java 岸侧近黑 | JS 岸侧近黑 | JS 水侧近黑 |
|---|---|---|---|
| water-edge-1 | 11.10%（2087/18805） | 0.98%（268/27361） | **0** |
| water-edge-2 | 10.88%（2506/23036） | 0.96%（150/15653） | **0** |
| water-edge-3 | 14.23%（4163/29259） | 0.53%（42/7987） | **0** |
| deep-shallow | 0.0% | 1.27%（142/11169） | **0** |
- Java 岸侧 10.88–14.23% 近黑的来源：**Java 自身暗色石地纹理**（近黑均色 (26,25,25)/(34,34,36)/(11,11,11) 中性灰黑，pebble speckle 地形）**+ 未探索战争迷雾**（minimap 大片纯黑未探索区覆盖近岸）——VLM 复核 java-water-edge-1 确认"陆地侧暗带是暗色石地纹理、独立地形类型，非渲染 artifact"。
- 修复前指纹（tile 对齐三角黑楔 RGB(16,16,21)→(6,6,7) 链 + 水侧硬边无 rim）在 JS 端**全部消失**：JS 水侧近黑 0；JS 岸侧残量为离散单像素 speckle（top_cols 每列 5–8 px），低于 Java 自身水平；JS 水侧出现浅色 rim/froth 带（VLM js-water-edge-1 确认）——正是 A4 预测的修复后指纹。

### 2. 边缘 1:1 判定（双口径）
- 模板匹配（matchfinal.json）：组合分 edge-1 0.63 / edge-2 0.69 / edge-3 0.60 / deep-shallow 0.80；相机消歧（v2b-disambig.json）hit：edge-1 1.0 / edge-2 0.674 / edge-3 0.978 / deep-shallow 1.0 —— JS/Java 同世界坐标成立。
- 同世界 4×4 tile 矩形对齐（v2b-final.json）：water IoU 0.8048/0.823/0.8901/0.9494，mean |RGB| diff 13.78/18.23/14.77/22.44。
- VLM 复核（V2c，9 图）：edge-1/edge-2/deep-shallow 合成——JS 无黑边/黑楔/竖条带，水侧位置、渐变方向与阶梯形态与 Java 一致；java/js/cand 全屏——无 artifact。
- 两处 VLM 误报均被像素级定量否定：v2bf-ds-sd 的"竖条带"（JS 半幅列亮度残差 std 0.29 vs Java 0.86，近黑像素 2/147456）；v2b2-edge3 的"黑 outline"（JS 半幅近黑 68 px=0.61% vs Java 744=3.44%，水侧 0；实为深蓝浅滩 rim，B≈78–100 非黑）。

### 3. 浅深交界
- v2bf-synth-deep-shallow-sd（IoU 0.9254）：交界方向/对比大体一致；JS 深水色欠饱和（深水区 mean |RGB| diff 22.9，B 通道低 ~15–25）；无黑边无条带（VLM 条带说法被列亮度分析否定）。
- V2 自身 ds-vlm：深水波纹 overlay 正常、无黑方块。

## 综合验收结论：**PASS-with-notes**
- Issue 2 缺陷指纹（岸侧黑楔链 + 水侧硬边）已消除，量化与 VLM 双口径一致；边缘渐变方向/形态与 Java 一致；浅深交界正常。
- Notes（可接受差异，不阻塞）：① JS 水色整体比 Java 略欠饱和（mean |RGB| diff 13.8–24.5）；② edge-3 岸 rim 色调差（Java 亮蓝 rim B≈141 vs JS 深蓝 B≈100，限 2–8px 岸带；疑与 0.75-tile 残余对齐偏移下的不同 tile 对 edge cell 有关）；③ v2b-final2 的 edge-3 对齐失败（IoU 0.0）为测量工件（v2b2 run 0.8901 有效）；④ Java 岸侧高近黑属其自身地形/迷雾，非 JS 缺陷。

## 证据归档
- /home/z/my-project/agent-ctx/W25-V2-EVIDENCE/：**150 文件**（原 V2/V2b 141 + V2c VLM 复核 9）= 84 png + 27 json + 14 py/sh + grid 文本/日志/pid 等。

## 遗留项（V2/V2b 未做，从产物推断）
1. **animateWater 关路径回归未做**（无 settings→graphics 切换证据；B2 修复的 drawnLayers 排序同时驱动 useFx on/off 两路径，理论同受保护，无实测）。
2. **erekir tar/slag 液体湖岸回归未做**（V2 仅测 Ancient Caldera；B2 索引修复覆盖全部 7 个 ShaderLayer，无实测）。
3. edge-3 终版对齐失败需下轮重跑（或采用 v2b2-synth-water-edge-3 的 IoU 0.8901 结果，已足够）。
4. VLM 对深水波纹/暗蓝 rim 的两处误报：判读流程需像素级定量复核兜底（V2c 已建立该流程）。

## V2 流程中发现的产品/流程问题（如实）
1. V2 会话 ~20:19 死亡未归档（由 V2b 20:44 重拉起补救）；JS dev server/页面在 V2 死亡期间回到主菜单（js-live-check）。
2. Java 参照会话测试中发生一次 Game Over（chk-vlm：Waves Defeated 2，建筑被毁 1），经 back 恢复——参照会话的偶发事件，非产品缺陷。
3. Java headless 环境噪声：java.log 充满 OpenGL 4.6 初始化失败回退（GLXBadFBConfig）与 ALSA 错误（headless 正常，无碍截图）。
4. 模板匹配 edge-3 的岸带直方图分 ish=0.0（相机错位所致），靠 V2b 消歧补救——测量方法学教训。
5. JS 与 Java 的水色系统差（JS 欠饱和）如追求像素级 1:1 可下轮深挖。

## 清理（V2c）
- `agent-browser --session W25-V2 close` + pkill chrome（user-data-dir=/tmp/agent-browser-chrome*）→ pgrep chrome 归零确认（详见最终报告）。
