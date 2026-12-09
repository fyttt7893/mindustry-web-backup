# W19-A1 PROGRESS — #22 传送带物品贴图撕裂 / #23 地板贴图撕裂

- ID: W19-A1
- 任务号: #22, #23
- 所有权文件: graphics/**（renderer, blockrenderer, drawparts, unitrenderer, minimap, layer）, world/tile.ts, world/world.ts
- 开始时间: 2026-12-09 ~15:00 UTC
- 基线: 37a6d51 (W19-restore) + auto-backup 提交

## 背景（主控通知）
- W18-B1 曾落地 "UV/filtering batch+region+shaders" 修复（shaders.ts highp UV、region.ts 1x1 quarter-texel inset、batch.ts 255/254 mix alpha 等），针对 #22/#23 类撕裂
- 基线已从镜像 merge 回 W16-W18 修复，需重新验证现状再决定剩余工作

## Log
- (start) 读 W19-SHARED-BRIEF.md + W18-A2-PROGRESS.md + W18-B1-PROGRESS.md + W18-B3-PROGRESS.md（UV 相关部分）
- W18-A2 关键结论: item 22 conveyor per-item z 已在 W18 R6 落地（distribution.ts，A2 所有）；item 23 floor blend logic OK，属 UV/atlas 问题；StaticMeshRenderer 复用共享 sprite-batch shader → highp fix 自动覆盖 floor cache
- 下一步: grep 验证 B1 修复在当前 HEAD 是否存在；重新 Read 所有权文件
