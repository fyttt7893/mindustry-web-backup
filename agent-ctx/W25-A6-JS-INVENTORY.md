# W25-A6 — JS 端 mdtx 设置现状静态盘点（Issue 3）

- 波次/任务：W25-A6（`?mdtx=true` 后 MindustryX 设置面板缺失或无效）
- 方法：纯静态代码盘点（未启动浏览器、未改任何 src/ 文件）
- 基线：`/home/z/my-project/src/game/`（mods/mdtx/ 20 文件 + arc/settings.ts + mindustry/ui/*）
- 参照矩阵：`agent-ctx/W23-F-COVERAGE.md`（MindustryX 覆盖矩阵）

---

## 1. `?mdtx=true` 完整加载链（文件+行号）

```
src/app/page.tsx L102-106
  └─ 动态 import('@/game/boot/launcher') → bootGame(canvas)
src/game/boot/launcher.ts L57
  └─ import { mdtxEnabled } from '../mindustry/core/vars'
src/game/mindustry/core/vars.ts L274-287 readMdtxEnabled()
  └─ URLSearchParams(window.location.search).get('mdtx')，接受 true/1/yes（不区分大小写）；
     模块加载时读一次（reload-only），SSR 下 false
src/game/boot/launcher.ts L484  Core.settings = settings   ← 共享 Settings 单例挂载
src/game/boot/launcher.ts L608  app.start(listener)       ← 主循环已启动
src/game/boot/launcher.ts L617-621
  └─ if (mdtxEnabled) 动态 import('../mods/mdtx').then(m => m.activate())
     （失败仅 Log.err('mdtx', …) 吞掉，无 UI 提示）
src/game/mods/mdtx/index.ts L63-98 activate()
  ├─ initTimeControl / initDamagePopup / initWaveInfo / initSpawnShow /
  │  initMouseInfo / initRenderExt / initRadar / initMinimapExt /
  │  initShiftReplace / initCoreItems                                  （L69-80）
  ├─ initOverlayUI()                                                    （L84）
  └─ registerWindow: quickTool / mappingTool / coreItems / waveInfo      （L87-93）
     全部 availability = state.isGame（inGameOnly）
```

关键时序：`activate()` 在 `app.start()` 之后执行（launcher.ts L608→L617），即 scene/renderer/Groups 均已就绪；`Core.settings` 在 L484 已挂载，早于 activate()。

**注意：index.ts 的 activate() 没有导入/调用 W23-F 新增的 auxiliary / controlgroups / teamsstats / unitfactory（详见 §7）。**

## 2. Settings 类（Java `mindustry.core.Settings` 对应物）现状

位置：`src/game/arc/settings.ts`（arc.util.Settings 的 localStorage 移植）。

- **API 完整**：`has/put/get/getBool/putBool/getInt/putInt/getFloat/putFloat/getString/putString/getObject/putObject/getJson/putJson/remove/clearAll/toggle/defaults/name`（L77-199）。
- **持久化**：单 JSON 对象写 localStorage，**storage key = `'arc-settings'`**（L11 `STORAGE_KEY`）；每次 `put()` 立即 `save()`（L87-91 自动落盘）。SSR/无 localStorage 时退化为内存（L33-40）。
- **共享单例**：`export const settings = new Settings()`（L203）。
- **挂载链**：launcher.ts L484 `Core.settings = settings`；`mindustry/core/vars.ts L238-240 appSettings()` 返回 `Core.settings ?? sharedSettings` —— mdtx 的 CheckPref/IntPref 全部经 `appSettings()` 读写这同一个实例（mods/mdtx/settings.ts L30/L37/L57/L64）。
- mindustry/ui 下另有 7 处本地 `appSettings()` 声明（net-client.ts L211、mobileui.ts L124、hud.ts L152、safemargins.ts L50、dialogs.ts L111、soundctl.ts L39、bundles.ts L55、vars.ts L238），全部指向同一 `Core.settings`。

## 3. `mods/mdtx/settings.ts` — 设置项全集（key / 类型 / 默认值）

类：`CheckPref`（L25-47，named persisted bool，get/set/toggle/getDefault）、`IntPref`（L52-68，named persisted int）。持久化均走 `appSettings()`。

| Pref 常量 | key | 类型 | 默认 | 定义行 |
|---|---|---|---|---|
| damagePopupPref | `mdtx.damagePopup` | bool | true | settings.ts L73 |
| healPopupPref | `mdtx.damagePopup.showHeal` | bool | true | L75 |
| spawnerShowPref | `mdtx.spawnerShow` | bool | true | L78 |
| mouseInfoPref | `mdtx.mouseInfo` | bool | true | L80 |
| unitHidePref | `mdtx.unitHide` | bool | false | L85 |
| unitHideExcludePlayersPref | `mdtx.unitHideExcludePlayers` | bool | true | L87 |
| unitHideMinHealthPref | `mdtx.unitHideMinHealth` | int | 0 | L89 |
| noBulletShowPref | `mdtx.noBulletShow` | bool | false | L91 |
| blockRenderLevelPref | `mdtx.blockRenderLevel` | int(0..2) | 2 | L93 |
| drawBarsPref | `mdtx.drawBars` | bool | false | L95 |
| drawBarsMendPref | `mdtx.drawBarsMend` | bool | false | L97 |
| healthBarMinHealthPref | `mdtx.healthBarMinHealth` | int | 0 | L99 |
| unitHealthBarPref | `mdtx.unitHealthBar` | bool | false | L101 |
| radarPref | `mdtx.radar` | bool | false | L108 |
| minimapExtPref | `mdtx.minimapExt` | bool | true | L111 |
| coreItemsShowItemPref | `mdtx.coreItems.showItem` | bool | true | L116 |
| coreItemsShowUnitPref | `mdtx.coreItems.showUnit` | bool | true | L117 |
| coreItemsShowPlanPref | `mdtx.coreItems.showPlan` | bool | true | L118 |
| coreItemsShowPowerPref | `mdtx.coreItems.showPower` | bool | true | L119 |

**定义在其它文件的 mdtx pref（同属 CheckPref/IntPref 体系）：**

| Pref | key | 默认 | 定义 |
|---|---|---|---|
| overlayButtonPref | `mdtx.gameUI.overlayButton` | true | overlayui.ts L434 |
| autoFillCooldown | `mdtx.autoFill.cooldown` | 300 | auxiliary.ts L118 |
| autoFillMinFill | `mdtx.autoFill.minFill` | 5 | L119 |
| autoFillFillStorageBlock | `mdtx.autoFill.fillStorageBlock` | false | L120 |
| autoFillFillDistribution | `mdtx.autoFill.fillDistribution` | false | L121 |

**mdtx 读写的 vanilla 键**（无 `mdtx.` 前缀）：`effects`（tooltable.ts L288-289）、`forceBoost` / `autotarget` / `detach-camera`（auxiliary.ts L240/L246/L309-310）、`coreitems`（coreitems.ts L441/L444，hud.ts L1232 消费）。
**窗口状态键**：`mdtx.overlayUI.<name>`（JSON {enabled,pinned,cx,cy}，overlayui.ts L191-193 读 / L234 写）。

## 4. 设置 UI 构建现状（面板存在！）

### 4.1 SettingsV2 设置对话框 — `tooltable.ts`

- 入口函数：`showMindustryXSettings()`（tooltable.ts L225-242）——`new Dialog(UI.get('settings'))`，非模态（isModal=false），margin 16，尺寸 ≤600×800，含 pane + close 按钮。
- 内容 `buildSettingsTable()`（L176-222）＝ SettingsV2.buildSettingsTable 1:1：搜索框 + Icon.filter「只看已修改」+ 分类（damagePopup/entityRender/gameUI/block/arc，标题 accent + 3px 下划线，L166-169/L200-207）。
- 行集 `settingRows()`（L119-163）：**12 个 CheckPref 复选行**（damagePopup.enable、damagePopup.showHeal、entityRender.unitHide、unitHideExcludePlayers、noBulletShow、gameUI.spawnerWaveDisplay、mouseInfo、overlayButton、arc.blockBars、blockBarsMend、unitHealthBar）+ **1 个 ChoosePref 滑条行**（block.renderLevel 0/1/2，L135-157）。
- 每行带 per-row 重置按钮（resetButton L95-99）、复选框 `box.update(() => box.setChecked(pref.get()))` 每帧回读（L110）→ 实时生效+多入口同步。

### 4.2 打开方式 / 入口链（这是问题核心）

```
游戏内（state.isGame）
① 左缘齿轮按钮（overlayui.ts L488-495，visible ← overlayButtonPref，默认 true）
   或 Z 键（overlayui.ts L501-507，无输入框占用/无蓝图选择/无 ctrl 时）
   → toggle() 打开 OverlayUI「编辑模式」（bg 变暗 + tips + 底部 +/× 按钮，L464-485）
② 点底部 Icon.add「添加面板」（L473 → showAddPanel L517-549）
   → 浮动面板列出窗口：点击「快速设置(quickTool)」标题 → win.setEnabled(true)
③ quickTool 窗口（buildNewToolTable L264-307）出现：
   块/兵/弹/效/墙 快捷开关 + 雷达按钮（L271-297）
   + 底部齿轮按钮（L303，tooltip=自定义指令）→ showMindustryXSettings()
④ SettingsV2 设置对话框弹出 → 12 复选 + 1 滑条 + 搜索/过滤/重置
```

**quickTool 窗口默认不显示**：OverlayWindow 构造时 `data = getJson('mdtx.overlayUI.quickTool', { enabled: false, … })`（overlayui.ts L191-193）——`enabled:false` 是默认值，必须用户手动走 ② 启用。且 `availability = state.isGame`（index.ts L85-87）：**主菜单里 quickTool 会被列为「当前不可用的面板」**（showAddPanel L524-525）。

### 4.3 次级设置 UI

- coreItems 窗口的标题栏齿轮 → 浮动面板 4 个复选（coreItemsWindowSettings，coreitems.ts L410-425）。
- auxiliaryTools 的 AutoFill 浮动设置面板（auxiliary.ts L374-400，shift-click 打开）——**但 auxiliaryTools 窗口未接线，见 §7**。
- 窗口标题栏齿轮/锁定/关闭（overlayui.ts L252-262）。

## 5. 持久化 + 实时生效链（机制是通的）

- 写：CheckPref.set → `appSettings().putBool` → Settings.put → **立即 save() 到 localStorage('arc-settings')**（arc/settings.ts L87-91）。刷新页面后仍生效（settings.ts 头注释 L9-10 亦声明此行为）。
- 读/生效：各消费模块在 draw/update 钩子里**每帧轮询 `pref.get()`**，无缓存快照 → 改动即时反映：
  - damagepopup.ts L154（showHeal）、L179/L242（enable）
  - renderext.ts L142/L144/L149（unitHide 族）、L188/L194/L200（blockRenderLevel）、L211（drawBars）、L247（healthBarMinHealth）、L250（drawBarsMend）、L411（unitHealthBar）、L464（noBulletShow）
  - mouseinfo.ts L67、spawnshow.ts L58、radar.ts L136/L155、minimapext.ts L59
  - coreitems.ts L348/L378/L381-382/L391（setVisible 每帧）
  - overlayui.ts L492（左缘齿轮可见性）
- 对话框 UI ↔ 外部快捷开关双向同步（tooltable L110/L145 update 回读）。

## 6. 设置→行为联动矩阵（模块 × 设置键）

| 模块 | 读取的设置键 |
|---|---|
| damagepopup.ts | mdtx.damagePopup、mdtx.damagePopup.showHeal |
| renderext.ts | mdtx.unitHide、unitHideExcludePlayers、unitHideMinHealth、noBulletShow、blockRenderLevel、drawBars、drawBarsMend、healthBarMinHealth、unitHealthBar |
| mouseinfo.ts | mdtx.mouseInfo |
| spawnshow.ts | mdtx.spawnerShow |
| radar.ts | mdtx.radar |
| minimapext.ts | mdtx.minimapExt（常开，无 UI） |
| coreitems.ts | mdtx.coreItems.showItem/showUnit/showPlan/showPower + vanilla `coreitems`（写，hud.ts L1232 读） |
| tooltable.ts | blockRenderLevel、unitHide、noBulletShow、vanilla effects/darkness、radar |
| overlayui.ts | mdtx.gameUI.overlayButton + mdtx.overlayUI.<name> JSON（窗口 enabled/pinned/center） |
| auxiliary.ts（未接线） | mdtx.autoFill.*（4 键）+ vanilla forceBoost/autotarget/detach-camera |
| timecontrol / waveinfo / spawnshow / shiftreplace / controlgroups / teamsstats / unitfactory / drawtext | 无 pref（无用户设置） |

## 7. W23-F 矩阵核对（一致性偏差）

`agent-ctx/W23-F-COVERAGE.md` 相关行：

| 矩阵行 | 矩阵说法 | 本次盘点实际 | 一致性 |
|---|---|---|---|
| features/Settings.java → settings.ts「✅ 完整 X 设置项+持久化」 | 已移植 | settings.ts 确有 CheckPref/IntPref + 19 pref + 持久化 ✓；**但 2 个 IntPref（unitHideMinHealth/healthBarMinHealth）在 SettingsV2 dialog 无 UI 行**（settingRows 未列） | ⚠️ 大体一致，UI 行有缺 |
| AuxiliaryTools.java → auxiliary.ts「✅ W23-F 新增」 | 已移植 | 文件存在（444 行，含 AutoFill 设置浮板 L374-400），**但 index.ts activate() 未 import/未 registerWindow → 窗口与设置 UI 全部不可达** | ❌ 矩阵超前（接线缺失） |
| ControlGroupTable.java → controlgroups.ts「✅ W23-F 新增」 | 已移植 | buildControlGroupTable()（L387）存在，**未接线** | ❌ 同上 |
| StatExt.java → teamsstats.ts「✅ W23-F 新增」 | 已移植 | buildTeamsStatsPanel()（L264）存在，**未接线** | ❌ 同上 |
| UnitFactoryDialog.java → unitfactory.ts「✅ W23-F 新增」 | 已移植 | showUnitFactoryDialog()/initUnitFactory()（L846/L867）存在；L866 注释自称 "called from index.ts activate()" 但 index.ts **无此调用**（且上游入口应是 mappingTool 窗口里的 Icon.waves 按钮，L843 注释） | ❌ 同上 |

铁证：grep 全 src/ 无任何文件 import `mdtx/auxiliary|controlgroups|teamsstats|drawtext|unitfactory`；index.ts（当前版本）imports 仅 timecontrol/damagepopup/waveinfo/spawnshow/mouseinfo/renderext/radar/minimapext/coreitems/shiftreplace/overlayui/tooltable。git 仅一个 auto-backup 提交，无法追溯掉线时刻，但 unitfactory.ts L866 的注释说明「本应由 activate() 调用」→ 属**漏接线**而非有意裁剪。

## 8. vanilla 设置菜单现状（用户预期挂点）

- `mindustry/ui/dialogs.ts L1339-1458 settingsDialog()`：分类只有 game / graphics / sound / dev（+ language/controls/data 跳转按钮）。**没有 MindustryX / settingV2 分类**（grep `MindustryX|settingV2|mdtx` 于 mindustry/ui/*.ts 仅命中 title-manager.ts——那是标题/favicon，非设置）。
- 上游 patch 0022-HC-Settings 会在 vanilla 设置菜单注入「MindustryX」分类 —— 本移植明确记录为 handover item（tooltable.ts 头注释 L42-45：「lives in mindustry/ui/dialogs.ts (another agent's file) — handover item」），**至今未做**。
- 暂停菜单入口存在：dialogs.ts L2688-2689 设置按钮 → UI.settings.show()（但进去后没有 MindustryX 分类）。

## 9. 缺口结论

### 9.1 设置面板存在与否

**存在**：`showMindustryXSettings()`（tooltable.ts L225）＋ quickTool 窗口（L264）＋ coreItems 窗口齿轮浮板（coreitems.ts L410）。持久化与实时生效机制均正常（§5）。

### 9.2 「缺失或无效」最可能根因（按可能性排序，附代码证据）

1. **vanilla 设置菜单无 MindustryX 分类（上游 patch 0022 未移植）**——用户按 Java 端习惯「暂停→设置」找 MindustryX 设置，必然扑空（dialogs.ts L1339-1389 只有 4 分类；tooltable.ts L42-45 注释自认 handover 缺口）→ 感知为「面板缺失」。
2. **入口三层嵌套且默认不可见**：SettingsV2 dialog 藏在 quickTool 窗口的齿轮里（tooltable.ts L303），而 quickTool 窗口默认 `enabled:false`（overlayui.ts L191-193）需经「左缘齿轮/Z 键 → 添加面板 → 快速设置」手动启用；且 `availability=inGameOnly`（index.ts L87）主菜单不可用（overlayui.ts L524-525 列为「当前不可用的面板」）→ 入口被埋。
3. **W23-F 4 个孤儿模块未接线**：auxiliary（AutoFill 设置浮板 + forceBoost/autotarget/detach-camera 开关）、controlgroups、teamsstats、unitfactory 均无 registerWindow/无 init 调用（§7）→ 这些设置项 UI 完全不可达 → 感知为「无效/缺失」。
4. **SettingsV2 dialog 内容缺 2 个滑条行**：unitHideMinHealth / healthBarMinHealth 两个 IntPref 有定义有消费（settings.ts L89/L99；renderext.ts L144/L247）但 settingRows()（tooltable.ts L119-163）无对应行 → 用户无法从 UI 调整（上游 RenderExt.java L66/L79 为 SliderPref 行）。
5. 次要：minimapExt 无开关 UI（settings.ts L109-111 注释自述）；minimap 按钮未接 HUD（tooltable.ts L34-38 deviation handover）。

「无效」（改了不生效/不持久化）在代码层**未发现**结构性缺陷：CheckPref 写→立即落盘、消费端每帧轮询、UI 每帧回读（§5）。若用户反馈的具体「无效」是 ①②③④ 造成的「找不到/改不了」，则均归入上述缺口而非运行时 bug。（运行时验证需浏览器，超出本任务静态边界。）

### 9.3 实现缺口清单（建议后续波次）

| # | 缺口 | 需要什么 | 预估落点 |
|---|---|---|---|
| G1 | vanilla 设置菜单 MindustryX 分类（patch 0022 对应物） | settingsDialog() 增 mdtxEnabled 门控分类：直接内嵌 settingRows() 或按钮跳 showMindustryXSettings() | dialogs.ts L1339+（handover 项归 dialogs 属主） |
| G2 | 4 个孤儿模块接线 | index.ts activate() 增 registerWindow('auxiliaryTools'/'controlGroup'/'teamsStats', build…) + initUnitFactory()；unitfactory 入口= mappingTool 窗口加 Icon.waves 按钮 | index.ts L63-98、tooltable.ts buildAdvanceToolTable |
| G3 | 窗口标题 bundle | mdtx-bundle.ts 增 mdtx.overlayUI.auxiliaryTools/controlGroup/teamsStats（现仅 4 窗口名 L38-41） | mdtx-bundle.ts |
| G4 | SettingsV2 补 2 个滑条行 | settingRows() 增 unitHideMinHealth(0..4000 step50)、healthBarMinHealth(0..4000 step50) Slider 行 | tooltable.ts L119-163 |
| G5 | minimapExt 开关（可选） | settingRows() 增一行（上游为常开，低优先） | tooltable.ts |
| G6 | 首次启用提示（可选） | activate() 后 announce（mdtx.activated 已有文案，mdtx-bundle.ts L139）以暴露入口 | index.ts |

## 10. 本次未发现的问题（负面清单，供排除）

- localStorage 键冲突：无 —— mdtx 键全部 `mdtx.*` 前缀，与 vanilla 键同库共存（arc-settings 单 JSON 对象）。
- CheckPref 异常兜底：get() 内 try/catch 回退默认值（settings.ts L29-34）—— SSR 场景安全。
- Core.settings 时序：activate() 晚于 L484 挂载，无空引用窗口期。
