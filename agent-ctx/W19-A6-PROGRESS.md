# W19-A6 PROGRESS — 指挥模式指示光 (#6 指示光部分) + 指挥模式功能 (#17)

- ID: W19-A6
- 任务号: #6(指示光部分)、#17
- 所有权文件: src/game/mindustry/ai/**、src/game/mindustry/game/attack-indicators.ts
- 开始时间: 2025-12-09 ~15:00

## 步骤 0: 环境确认
- /home/z/mindustry-ref 不存在（简报路径失效）。
- 替代方案：已从 GitHub Anuken/Mindustry 克隆 sparse checkout 到 /tmp/mindustry-ref，并 checkout **tag v159.7**（port 头注释明确基于 v159.7）。含 core/src/mindustry/{input,ai,entities/comp,graphics,game}。
- 注意：v159.7 无独立 CommandMode.java（该类不存在于任何版本——command mode 逻辑在 InputHandler.java 中）。
- 现有 port 文件：ai/types/command-ai.ts (1135 行/47KB，有基础)、game/attack-indicators.ts (112 行)。

## 下一步
- 精读 InputHandler.java 的 command mode 段（选择/命令下发/绘制）。
- 精读 CommandAI.java 全量。
- 对照 port 现状做差距分析。
