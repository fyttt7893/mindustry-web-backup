# W25-V1 PROGRESS — Issue 1 真实浏览器验收：Ground Zero 供弹+胜利链

## 心跳
- 2026-12-19 16:10 [START] 任务启动。静态查证已完成：console.ts(F8 runConsole/__consoleScope)、mapobjectives.ts(objectiveFlags/TimerObjective ×60)、logic.ts(checkGameState L254-275 capture 条件: waves && enemies==0 && winWave>0 && wave>=winWave && !isSpawning)、research.ts(captureSector 持久化 localStorage arc-settings sector-captured-serpulo-170)、campaign canSelect(L1447-1459 frozenForest 解锁=parent preset groundZero captured)、GZ 5 个世界处理器 mlog 已从 msav dump（#1 spawnWave→spawnwave natural(skipWave)、#2 allowWaves→setrule waveTimer/waveSending、#5 duoAmmo 检查、#3 scatterAmmo 检查）。地图布局已规划（core@128-130,54-56 / 铜矿 y44-49 / 铅矿 x108-113）。
- 2026-12-19 16:12 [PLAN] 真实交互全链：主菜单→Play→Campaign→Serpulo→GZ Launch→真实点击采矿15铜→真实建造菜单放置 drills/conveyors/duo×2/墙×6→传送带供弹→F8 控制台状态查询（duoAmmo flag 前后对比）→时序加速(objectiveTimerMultiplier/wavetime，命令原文留档)→wave 10 炮塔真实击杀→capture→胜利 announce 截图→frozenForest 解锁前后对比。证据 → /tmp/w25/v1/。浏览器会话期间不写项目树。
