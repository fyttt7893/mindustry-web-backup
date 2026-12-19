W25-A2 heartbeat: 2026-12-19 14:41:31 任务启动，开始JS现状盘点
W25-A2 heartbeat: 2026-12-19 14:41:40 已定位关键文件 mapobjectives.ts / logic.ts / state.ts，开始读取
W25-A2 heartbeat: 2026-12-19 14:42:44 已确认 mapobjectives/logic 端口存在；gz.supplyturret=给炮塔供弹 来自bundle。下一步解包 groundZero.msav 检查 objectives 原始JSON
W25-A2 heartbeat: 2026-12-19 14:46:03 已读完 objectives/rules/planets 数据面；GZ objectives 17个已从 msav dump 提取，开始追 preset→rules 应用链与 mapio 装载链
W25-A2 heartbeat: 2026-12-19 14:47:50 开始追 entityio 的 map 建筑读取（world-processor 代码装载链）
W25-A2 heartbeat: 2026-12-19 14:55:00 VM链路测试通过：GZ处理器#5 fetch→sensor→setflag→duoAmmo 在port的mlog VM上端到端成立。开始排查游戏级接线（tick/accumulator/建筑索引）
W25-A2 heartbeat: 2026-12-19 15:01:32 【根因确认】首载坏/次载好已复现：GZ 世界处理器 mlog 在地图加载时装配，而 logicVars 内容常量(@duo/@sharded/@ammo)只在首个处理器 tick 时惰性注册 → 首次进图 fetch/sensor 全部空转，duoAmmo 永不置位。开始盘点胜利链缺口
