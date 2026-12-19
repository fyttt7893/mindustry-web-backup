# W25-A6 心跳日志（Issue 3 JS 端 mdtx 设置现状盘点）

- 任务：纯静态盘点 JS 端 mdtx 设置（不启动浏览器，不改 src/）
- 状态：STARTED 2025-01-30（子代理 W25-A6）

## 心跳
- [x] T0 创建 /tmp/w25/a6/ 与本心跳文件；确认 src/game 目录结构（mods/mdtx/ 共 20 文件含 settings.ts；arc/settings.ts 存在；boot/launcher.ts 存在）
- [x] T1 加载链已确认：page.tsx L102→动态 import boot/launcher→bootGame；vars.ts L274-287 readMdtxEnabled（?mdtx=true/1/yes，模块加载时读一次）；launcher.ts L617-621 mdtxEnabled→动态 import('../mods/mdtx')→activate()（app.start 之后）；launcher.ts L484 Core.settings=共享 settings（localStorage 'arc-settings'）
- [x] T2 settings.ts 精读完成：CheckPref/IntPref + 19 个 pref（另 overlayui.ts L434 overlayButtonPref、auxiliary.ts L118-121 4 个 autoFill pref）；UI=tooltable.ts showMindustryXSettings（SettingsV2 dialog，搜索/onlyModified/分类/滑条/重置）
- [x] T3 各模块设置键联动：damagepopup(damagePopup/showHeal)、renderext(8 个)、mouseinfo、spawnshow、radar、minimapext、coreitems(4 个 show* + 'coreitems')、auxiliary(4 个 autoFill + vanilla forceBoost/autotarget/detach-camera)、tooltable(effects/darkness)、overlayui(overlayButton + mdtx.overlayUI.<name>)
- [x] T4 W23-F-COVERAGE.md 已读：Settings.java→settings.ts 标 ✅ 完整；W23-F 新增 4 模块（auxiliary/controlgroups/teamsstats/unitfactory）均存在但 **index.ts activate() 未导入 → 未接线（孤儿模块）**
- [x] T5 dialogs.ts L1339 settingsDialog（vanilla）确认：game/graphics/sound/dev 分类，**无 MindustryX 分类**（patch 0022 handover 未做）
- [x] 产出 W25-A6-JS-INVENTORY.md（已完成，10 节：加载链/Settings 类/pref 全集/UI 入口链/持久化与生效/联动矩阵/W23-F 核对/vanilla 菜单/缺口结论/负面清单）
- 状态：DONE 2025-01-30。结论摘要：设置面板代码存在（tooltable.ts showMindustryXSettings）但入口三层嵌套+quickTool 默认 enabled:false+inGameOnly；vanilla 设置菜单无 MindustryX 分类（patch 0022 handover 未做）；W23-F 四模块（auxiliary/controlgroups/teamsstats/unitfactory）未接线；2 个 IntPref 无 UI 行。
