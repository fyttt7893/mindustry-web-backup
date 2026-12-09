# W19-A8 PROGRESS — TextField 选中高亮 (#19) + 移动端软键盘 (#20)

Task ID: W19-A8 | 问题号: #19 #20
独占文件: src/game/arc/scene/widgets.ts, src/game/arc/scene/element.ts, src/game/arc/graphics/font.ts
开始时间: 2025-12-xx (W19 波次)

## 前人线索 (W18-A8 + W18-A1)
- W18-A8 Round 3 结论: widgets.ts drawSelection 调用在 L1889-1891 存在; styles.ts selection=tex('selection') L235, cursor L236;
  defaultField/nodeField/areaField/nodeArea 全传 selection+cursor (L447-468)。静态路径"看起来完整"，但从未完成 live 验证
  (每轮都因 OOM/infra 中断)。
- W18-A8 解码 aatls: selection 区域 1x1 @ (839,1492) rgb(152,154,164) 实心矩形; cursor 4x4 @ (1463,1002) rgb(192,192,189)。
- W18-A1: OSK hidden-input bridge 在 widgets.ts (acquireHiddenInput L1616-1626 inputmode mapping 已提交 bce5da4);
  W17-A9 R9-20 pointerdown capture hook 同步 focus 隐藏 input; TEMP PROBE console.info (L1459-1462) 待 live 验证后移除。
- 用户本轮仍报告 #19 #20 → 前人修复不完整或 live 路径断裂。需要 grep 验证基线后实际浏览器验证。

## TODO
- [ ] 读简报 + W18 progress (done)
- [ ] grep 验证基线: widgets.ts TextField drawSelection/hidden-input 是否在
- [ ] Java 对照: TextField.java 选区绘制 + cursor/selection 计算
- [ ] Live 验证 #19: focus TextField → 选中文本 → 截图 → 像素检查高亮
- [ ] 修复 #19
- [ ] #20: 检查 TextField keyboard hook 设计, 验证 focus 转移 + input 回灌
- [ ] 修复 #20 (widgets.ts 侧)
- [ ] lint
- [ ] 最终报告 agent-ctx/W19-A8.md
