# W19-C2 PROGRESS — 只读移植覆盖率审计（问题 #28）

- ID: W19-C2 | 任务: #28 质量检查+覆盖率检查（只读，绝不改代码文件）
- 所有权: 只读审计；仅写本文件 + agent-ctx/W19-C2.md
- 开始: 2025-07-19（W19 波次）
- Java 参考: /tmp/mindustry-ref/（注意：该树为**部分镜像**，仅 9 个顶级包 ai/content/entities/game/graphics/input/type/ui/world，543 java 文件；gen/io/logic/maps/net/core 包不在其中——用 W18-D1 基线 + agent-ctx/tmp/*-ref 局部副本交叉验证）

## 基线确认
- W18 的覆盖率审计 = **W18-D1-PROGRESS.md**（不是 W18-C2.md——那是字体栈对比器，本轮 W19-C2 任务范围不同）。以 W18-D1 的数字为基线做增量更新。
- W18-C2.md 的质量抽查结论（字体栈 T1-T32 表）本轮沿用为"质量抽查"输入之一。

## 日志
- [t0] 读 W19-SHARED-BRIEF.md（含 §0.5 基线更新：W16-W18 修复已 merge 回，+39k 行/+29 文件）。
- [t1] 确认 /tmp/mindustry-ref 结构：部分镜像（9 包 543 文件）。W18-D1 报告的 io/logic/maps/net/core/gen 包不在镜像里——需要其他证据源。
- [ ] 覆盖率总表（进行中）
- [ ] 质量抽查 5 类 × 3 方法
- [ ] arc 框架层覆盖
- [ ] stub/TODO 清单
- [ ] 数值校验抽查 20 个
- [ ] 最终报告 W19-C2.md
