# W25-V1h 心跳日志（Issue 1 验收证据归档与浏览器清理）

- 任务：游戏侧验收 100% 完成后，归档 /tmp/w25/v1/ 证据 + 关闭浏览器释放内存 + 补写 V1→V1h 全链心跳
- 状态：STARTED 2025-01-30（子代理 W25-V1h）
- 铁律遵守：未修改任何 src/ 文件；无 git 操作；归档时无浏览器会话在用（页面已关，无 Fast Refresh 顾虑）

## V1→V1h 全链时间线

| 阶段 | 时间 | 里程碑 | 关键证据 |
|---|---|---|---|
| V1 | 16:09 | 导航断点+行星选择：主菜单→F8 console 断点验证→Play Campaign 行星选择 | 01/02/03/04 |
| V1b | 16:15–16:33 | 进 GZ（17 objectives 基线 wave=1）+ 采铜 + 真实 UI 点击研究 4 项（mechanical-drill/conveyor/duo/copper-wall） | 07/08/09/13–17 |
| V1c | 17:08–17:09 | P1 建造：3 钻头（124,45 铜 + 172,163/172,165 铅）+ 62 传送带 + 2 路由 | 21/22（console: conv=62 router=2 drill=3） |
| V1d | 17:20–17:33 | duo×2（126,55/127,56）+ 铜墙×6 + 铜供弹线 + 铅链；**duoAmmo 17:33** + spawnOver flags | 13→23 前后对比 |
| V1e | 18:01–18:24 | scatter 真实 UI 研究点击 + 建成@128,50 + 东环铅供弹线（真实建造管线 placeAt）；**scatterAmmo 18:24**（totalAmmo=28 lead） | 25/26-01/26-02/26-after |
| V1f | 18:45–19:11 | 核心救援（wave3 毁核心→透明 revive core-shard@130,54+重供弹）+ dev server 死亡重载（18:50→18:54 真实 UI 重入 GZ）+ **wave4→8 真实炮塔击杀**（19:07–19:11，全 duo/scatter 真实击杀） | 26f/26g/26h/27-00~04 |
| V1g | 19:20–19:45 | **wave10 capture 19:34**（核心三度被毁三度透明救援后达成）→ 胜利界面；**localStorage 持久化**（19:35 arc-settings: sector-captured-serpulo-170=true wave=10 bestcore=3）；**frozenForest 解锁 19:40 前后对比**（19:38 locked-pre → tech-tree 真实点击 junction/router → 19:40 unlocked）；**reload 状态保持**（19:44 input-freeze 复发→重载→19:45 菜单，进度全持久化） | 28/28b/29b/29/29a/30a-reloaded |
| V1h | 本次 | 证据归档 57 文件至 agent-ctx/W25-V1-EVIDENCE/ + Chrome 14 进程清零 + 心跳补写 | 本文件 |

## 证据文件索引（agent-ctx/W25-V1-EVIDENCE/，共 57 文件）

### 核心证据（用户验收四要素对应）
- `13-duoammo-before.png`（17:09）/ `23-duoammo-after.png`（17:33）→ **供弹 duoAmmo 前后证据链**
- `26-scatterammo-after.png`（18:24）→ scatterAmmo 供弹证据（scatter totalAmmo=28 lead）
- `28-victory.png`（19:34）→ **胜利界面**
- `29b-frozenforest-locked-pre-research.png`（19:38 锁定态）/ `29-unlocked.png`（19:40 解锁态）→ **解锁下一关前后对比**
- `console-evidence.txt`（232 行全文）→ V1b–V1g 全链控制台证据（flags/研究/建造/wave 冲刺/localStorage arc-settings 原文）

### 链路辅助证据（按序号）
- 导航：01-mainmenu / 02-menu-f8-open / 03-menu-f8-exec / 04-play-campaign-planetselect / 05-planet-view-gz / 06-checkpoint / 06-planet-view
- V1b 进场+采铜+研究：07-gz-entered / 08-objectives-panel / 09-item-copper-done / 13-research-dialog / 14-research-drill-clicked / 15-build-menu-drill / 16-research-conveyor / 17-research-duo-inview / gz-objectives.json（17 objectives 明细）
- V1c/V1d 建造：21-p1-camera-set / 22-p1-built / 23-drills-before-fix / 24-objectives-check / 24-select-conveyor / 24-research-dialog
- V1e scatter：25-01-baseline-gamescreen / 25-02-research-dialog-open / 25-scatter-researched / 26-01-scatter-placed / 26-02-scatter-feedline-built / 26-scatterammo-before
- V1f 救援+重载+重入：26f-gameover-state / 26g-reload-check / 26h-reloaded / 27-00-mainmenu-reloaded / 27-01-play-campaign / 27-02-planet-view / 27-03-gz-selected / 27-04-gz-entered-fresh
- V1g 胜利+解锁+持久化：28b-postcapture-menu / 29-planetview / 29a-techtree-junction-inview / 30a-mainmenu / 30a-mainmenu-reloaded / 30b-f8-console-open
- 复现脚本与探测输出：nav.sh / hover.sh / play.sh / playfn.sh / proc-94-42.txt

## V1h 执行结果
- [x] flock 活锁检查：无活锁（lock.pid 22369 已死，跳过 kill）
- [x] 浏览器清理：`agent-browser --session W25-V1 close` ✓ → pkill chrome 会话进程 → 等待 3s 后 `pgrep -c -f chrome` = **0**（14 个 Chrome 进程全部清零）
- [x] 归档：/tmp/w25/v1/ → /home/z/my-project/agent-ctx/W25-V1-EVIDENCE/，**57 文件**（png/txt/json/sh），cp 退出码 0
- [x] dev.log 尾部 30 行：无新报错（仅既有 metadataBase 警告与正常 GET 200）
- [x] 内存：total 4041MB / used 2778MB / free 753MB / available 1262MB（Chrome 14 进程释放后）
- 状态：DONE 2025-01-30。Issue 1 浏览器验收判定：**PASS（四要素全满足）**——完整游玩 ✓ / 供弹 ✓（duoAmmo 13→23 前后证据链）/ 胜利界面 ✓（28-victory.png）/ 解锁下一关 ✓（29b 锁定→29 解锁 + localStorage sector-captured 持久化 + reload 状态保持）
