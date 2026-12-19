# W25-A5 — MindustryX 设置系统 1:1 规格

> 源码：TinyLake/MindustryX commit **fab0ce88c6dbbcd1c5b00347f3d0e113237e8d28**（2026-12-18 21:40 +0800，master）
> 快照：`/tmp/w25/a5/MindustryX-snapshot/`（供后续波次用）
> 基线：Mindustry Java v160.8（mod.hjson `minGameVersion: "160.8"`），displayName `MindustryX Loader`，author WayZer
> JS 现状对照只读基线：`/home/z/my-project/src/game/mods/mdtx/`（19 个模块文件）

---

## 1. UI 入口结构（设置从哪里打开）

### 1.1 初始化时序（Hooks.java / UIExt.java / Settings.java）

```
Hooks.beforeInit()   [Vars.init 前]  → registerBundle()(bundle-mdtx 覆盖加载)
                                    → SettingsV2.init()   ← 处理 lateInit（addFallback 旧键迁移）
                                    → BindingExt.init() / DebugUtil.init()
Hooks.init()         [ClientLoad]    → LogicExt.init() / RenderExt.init() / TimeControl.init()
                                    → UIExt.init()
                                        ├─ UIExtKt.init()        ← 注册 OverlayUI 的 12+1 个窗口
                                        ├─ Settings.addSettings() ← ★ 主设置菜单加 "MindustryX" 分类
                                        │    └─ ArcOld.addSettings() ← 第二个分类 "@settings.arc"（学术功能）
                                        └─ AutoUpdate.initUI()
```

### 1.2 主设置菜单的 MindustryX 分类（Settings.java L12-27）

原版 `SettingsMenuDialog` 被 patch（patches/client/0022-HC-Settings.patch）改造：菜单按钮循环
`categories`（原版 game/graphics/sound/dev 4 个 + mod 注入的自定义分类），`visible(index)` 取
`tables.get(index).build()`。

`Settings.addSettings()` 注入两个自定义分类（走 `ui.settings.getCategories().add(new SettingsCategory(...))`）：

| 分类 bundle key | 显示名（zh） | 图标 | 内容 |
|---|---|---|---|
| `@settings.category.settingV2` | `[gold]MindustryX` | `Icon.box` | SettingsTable.build() → **SettingsV2.buildSettingsTable(this)**（约 89 个注册项，见 §2） |
| `@settings.arc` | `settings.arc = 学术功能` | `Icon.star` | **ArcOld.addSettings()** 的原版 SettingsTable API 29 项（见 §3） |

即 MindustryX 在原版主设置菜单有**两个 tab 分类按钮**：`[gold]MindustryX`（V2 新设置）与 `学术功能`（旧 ARC 设置）。

### 1.3 第二入口：quickTool 窗口的齿轮（NewToolTable.kt L82-99）

OverlayUI quickTool（快速设置）窗口内 `Icon.settings` 按钮 → `Dialog("@settings")`，
`cont.pane { SettingsV2.buildSettingsTable(it) }`——非模态、居中、margin 16、
宽 ≤ min(parent, 600)、高 ≤ min(parent, 800)，closeOnBack。**与主设置分类共用同一 buildSettingsTable 内容**。

### 1.4 窗口级设置入口（OverlayUI）

每个 OverlayUI 窗口头部的齿轮按钮（`Icon.settingsSmall`）→ `showWindowSettings(window)`
浮动面板，展示该窗口的 `settings` 列表（WindowSetting 行 + 模块自有附加行，如 quickTool 的
quickButtons.customButtons、coreItems 的 showItem/showUnit/showPlan/showPower、radar 的
arcExtra.radarMode/radarSize——后者通过 `SettingsV2.bindQuickSettings` 也绑定到 NewToolTable 的
雷达按钮长按/Shift 点击）。

### 1.5 设置表 UI（SettingsV2.buildSettingsTable，SettingsV2.kt L346-386）

```
[搜索行] Icon.zoom + field(settingSearch) + Icon.filter(checked=onlyModified, tooltip @settingV2.onlyModified)
[内容]   按 category 分组（sortedBy key），每组:
           标题(bundle "settingV2.<cat>.category") accent 色 padTop10 padBottom5 center
           3px accent 下划线 growX padBottom10
           每行 padBottom4 growX
```

- 搜索匹配（L362-364）：`category.key` / `category.title` / `setting.name` / `setting.title` 四处 contains(忽略大小写)。
- `onlyModified` 过滤：`Data.modified = get() != default`。

### 1.6 每行的控件形态（SettingsV2.kt）

| 类 | UI | 备注 |
|---|---|---|
| `CheckPref` | `CheckBox(title)` + expandX + 帮助(Icon.info→showInfo(description)) + 重置(Icon.undo) | changed→set; update→回读（双向绑定） |
| `SliderPref` | `Stack(Slider(min,max,step), Table(title outlineLabel + labelMap值))` minWidth220 growX + addTools | set 时 coerceIn(min,max) |
| `ChoosePref` | 同 Slider，但 labelMap = values 列表名 | `cycle() = (get()+1)%values.size` |
| `TextPref` | title + TextField/TextArea(prefRows) + addTools | set 时 trim |
| `Data<T>`(默认 UI) | title + `label{ get().toString() }` ellipsis gray + addTools | 用于 AutoUpdate.ignoreOnce 等数据型 |
| `ListData<T>` | 长按/编辑 UI（customButtons 有专属 collapser 编辑器） | UBJson 持久化 |
| `WindowSetting` | Icon.listSmall + title(宽148 ellipsis) + 位置 `[x,y][wxh]` + eye(开关)/lock(锁定)/resize(缩放滑条 0.2-3.0 step0.1) 三图标按钮 + addTools | 见 §4 |

每个 Data 都带：`addTools()` = 帮助按钮（bundle 有 description 时）+ 重置按钮（`Icon.undo`，
disabled 当 `get()==default`，tooltip `@settingV2.reset = [red]恢复默认设置`）。

---

## 2. SettingsV2 注册项全集（新 V2 设置，~89 项）

bundle 规则：名称 `settingV2.<name>.name`、描述 `settingV2.<name>.description`、
分类标题 `settingV2.<cat>.category`。`category = categoryOverride[name] ?: name.substringBefore('.')`。
存储：`ArcSetting → Core.settings.put/get`（原版 settings.properties）；复杂对象走
`UBJsonMapped`（JsonIO 序列化 byte[] 存 Core.settings）；`MemoryStore` 不持久化。

### 2.1 VarsX.kt（全局，L62-114）

| key | 类型 | 默认 | 显示名(zh) | 说明/读取点 |
|---|---|---|---|---|
| `additionInventoryColumns` | Slider 0-12 | 0 | 更宽的选择栏(额外列数) | patch 0028：物品/方块选择栏列数 +3/+4 |
| `minimapSize` | Slider 40-400 step10 | 140 | 小地图大小 | patch 0031 L92 |
| `arcTurretPlaceCheck` | Check | false | 炮台放置时显示禁建范围 | patch 0057 L139 |
| `arcTurretPlacementItem` | Check | false | 炮台显示不同弹药射程 | patch 0057 L143 |
| `staticShieldsBorder` | Check | false | 静止力墙边界 | patch 0017 shader u_static |
| `allUnlocked` | Check | false | 显示所有内容(含隐藏) | patch 0040 解锁逻辑 + 0060 WaveInfoDialog |
| `noPlayerHitBox` | Check | false | 取消玩家自身的碰撞[轻微作弊] | patch 0043 |
| `gameUI.itemSelectionHeight` | Slider 4-12 | 4 | 建筑选择框(右下角)行数 | patch 0058 placement 重建 |
| `gameUI.itemSelectionWidth` | Slider 4-12 | 4 | 建筑选择框(右下角)列数 | 同上 |
| `gameUI.researchViewer` | Check | false | 科技树透视器 | patch 0013，RenderExt.init 轮询 researchViewer |
| `maxSchematicSize` | Slider 64-257 | Vars.maxSchematicSize | 最大选择框(蓝图)大小(257=无限制) | Hooks.update L85 每帧 |
| `autoSelectSchematic` | Check | false | 蓝图自动选择 | SchematicsDialog patch |
| `gameUI.extendedCommandTable` | Check | true | RTS扩展按钮 | patch 0058 L2023 |

### 2.2 RenderExt.java（L59-81；init 每帧 Trigger.update 同步到静态字段 → 实时生效）

| key | 类型 | 默认 | 显示名(zh) |
|---|---|---|---|
| `entityRender.noBulletShow` | Check | false | 隐藏子弹[显著降低渲染(DW)开销] |
| `entityRender.payloadPreview` | Check | false | 载荷拾起预览 |
| `entityRender.unitHide` | Check (**MemoryStore 非持久**) | false | 隐藏单位 |
| `entityRender.unitHideExcludePlayers` | Check | true | 始终显示玩家单位 |
| `entityRender.unitHideMinHealth` | Slider 0-4000 step50 | 0 | 隐藏低于指定血量单位 |
| `gameUI.spawnerWaveDisplay` | Check | true | 出生点波次信息显示 |
| `gameUI.transportScan` | Check | false | 物流扫描模式(NewTransferScanMode) |
| `gameUI.mouseInfo` | Check | false | 显示鼠标坐标与距离 |
| `gameUI.announceRtsTake` | Check | true | 单位被分走时消息提示 |
| `gameUI.deadOverlay` | Check | false | 死亡时(观战)仍显示界面[可能闪退] |
| `debug.renderSort` | Check | false | 渲染排序(贴图排序，多图集+50%渲染性能) |
| `block.arcChoiceUiIcon` | Check | false | 显示装卸\|分类的物品图标 |
| `block.hiddenItemTransparency` | Slider 0-100 step2 | 0(关闭) | 带桥/交叉器内物品的不透明度 |
| `block.overdriveZoneTransparency` | Slider 0-100 step2 | 0(关闭) | 超速范围的不透明度 |
| `block.mendZoneTransparency` | Slider 0-100 step2 | 0(关闭) | 修复范围的不透明度 |
| `block.healthBarMinHealth` | Slider 0-4000 step50 | 0(全部显示) | 建筑血量显示最低血量 |
| `block.renderLevel` | Choose [隐藏全部建筑,只显示建筑状态,全部显示] | 2 | 建筑渲染等级 |
| `block.showOtherTeamState` | Check | false | 查看其他队伍建筑状态(只读) |
| `block.logicDisplayNoBorder` | Check | false | 去除显示屏边框 |

### 2.3 DamagePopup.java（L41-45）

| key | 类型 | 默认 | 显示名(zh) |
|---|---|---|---|
| `damagePopup.enable` | Check | false | 开启血量跳字显示 |
| `damagePopup.playerOnly` | Check | true | 仅玩家自己的(包括控制的) |
| `damagePopup.showHeal` | Check | false | 回血跳字(否则只显示伤害) |
| `damagePopup.minHealth` | Slider 0-4000 step50 | 600 | 最低血量限制 |

读取点：`handleEvent`（HealthChangedEvent）逐条 get。

### 2.4 LogicExt.java（L26-35；init 里 Trigger.update 每帧同步到静态字段）

| key | 类型 | 默认 | 显示名(zh) |
|---|---|---|---|
| `gameUI.invertMapClick` | Check | false | 反转小地图的左右键点击 |
| `worldCreator` | Check | false | 创世神(无视限制放置/拆除任何方块) |
| `terrainSchematic` | Check | false | 地形蓝图(复制地形墙体) |
| `debug.reliableSync` | Check | false | 使用TCP发送全部数据包(patch 0054) |
| `debug.limitUpdate` | Slider 0-100 step1 | 0(关闭) | 限制更新(patch 0038 视口外停算) |
| `block.rotateCanvas` | Check | false | 蓝图旋转时旋转画板内容[可能崩溃] |
| `block.editOtherBlock` | Check | false | 编辑其他队伍建筑[限单机,作弊] |

### 2.5 其余模块

| key | 类型 | 默认 | 显示名(zh) | 定义/读取 |
|---|---|---|---|---|
| `collectMetrics` | Check | true | 匿名信息采集 | MetricCollector.kt L20（另有非 UI 键 `MetricCollector.lastPost` Long、`MetricCollector.lastCrashMod` String） |
| `replayRecord` | Check | false | 多人游戏录像 | ReplayController.java L32 |
| `logicSupport.visible` | Check | true | 编辑器显示逻辑辅助 | LogicSupport.java L31 |
| `logicSupport.changeSplash` | Check | true | 变量变动闪烁 | L32 |
| `logicSupport.memoryColumns` | Slider 2-15 | 10 | 内存元显示列数 | L33 |
| `logicSupport.memoryDecimal` | Slider 0-8 | 0 | 内存元显示精度 | L34 |
| `coreItems.showItem` / `showUnit` / `showPlan` / `showPower` | Check×4 | true×4 | 显示核心物品/单位数量/建筑中数量/电网信息 | NewCoreItemsDisplay.java L53-56（同时是窗口齿轮面板行） |
| `gameUI.overlayButton` | Check | true | OverlayUI按钮[推荐PC快捷键Z] | OverlayUI.kt L451 |
| `gameUI.menuFloatText` | Check | true | 首页浮动标语 | MenuFloatLabel.java L12 |
| `githubAcceleration.enabled` | Check | true | 启用GitHub加速 | GithubAcceleration.kt L92 |
| `githubAcceleration.cache` | Check | true | 启用静态资源缓存 | L93 |
| `githubAcceleration.cacheExpire` | Slider 10-1440 step10 | 120 | 缓存过期时间(min) | L94 |
| `githubAcceleration.maxRetries` | Slider 1-8 | 3 | 最大尝试次数 | L95 |
| `githubAcceleration.proxies` | ListData<ProxyConfig> | gh.tinylake.top + ghproxy.com | 镜像站列表 | L97 ProxyListData（自定义编辑 UI） |
| `arcExtra.colorizedContent` | Check | false | 使用彩色物品名字 | ArcOld.java L32 |
| `arcExtra.backgroundPath` | Text | "" | 首页-自定义背景(完整路径) | L33 |
| `block.arcPlacementEffect` | Check | false | 建筑放置特效 | L34 |
| `arcExtra.schematicShare` | Check | true | 接收蓝图分享 | L35 |
| `arcExtra.radarMode` | Slider 1-30 | 1 | 雷达扫描速度 | ArcRadar.java L52 |
| `arcExtra.radarSize` | Slider 0-50 | 0(固定大小) | 雷达大小 | L53 |
| `autoFill.cooldown` | Slider 0-3000 step100 | 300 | 操作冷却(ms) | AutoFill.kt L22 |
| `autoFill.minFill` | Slider 1-20 | 5 | 最小装填个数 | L23 |
| `autoFill.fillStorageBlock` | Check | false | 允许往容器/仓库内填充 | L24 |
| `autoFill.fillDistribution` | Check | false | 允许往塑钢/桥中填充 | L25 |
| `AutoUpdate.showUpdateDialog` | Check | true | 检测到新版本提示 | AutoUpdate.kt L62 |
| `AutoUpdate.useSdl3` | Check | VarsX.isSdl3 | 使用 SDL3 桌面版[仅桌面] | L63 |
| `AutoUpdate.ignoreOnce` | Data\<String\> | "" | 跳过当前版本 | L64（默认 UI=当前值+重置） |
| `AutoUpdate.ignoreUntil` | Data\<String\> | "" | 7天不再提示 | L65 |
| `quickButtons.customButtons` | ListData\<CustomButton\> | [] | 自定义指令 | NewToolTable.kt L156（旧键迁移 arcQuickMsg*） |

（bundle 另有 `settingV2.quickButtons.columns` 键——**代码无对应定义，死键**；现网格自适应。）

### 2.6 OverlayUI 窗口设置（13 个 WindowSetting，UIExtKt.kt L29-65 + BroadOverlay）

每个窗口一个 `SettingsV2.Data<WindowData>("overlayUI.<name>", WindowData::class.java, WindowData())`，
UBJsonMapped 持久化为 byte[]。WindowData 字段：`enabled, pinned, center:Vec2, size:Vec2?,
constraintX/Y:Constraint?, scale:Float(默认1)`。UI 行：标题 + 位置信息 + eye(开关)/lock(锁定)/
resize(0.2-3.0 缩放滑条)。

注册名 → 窗口（title bundle `settingV2.overlayUI.<name>.name`）：
`debug`(Debug面板) / `auxiliaryTools`(辅助按钮, inGame) / `quickTool`(快速设置, inGame, resizable,
附加 customButtons) / `mappingTool`(作图工具箱, inGame) / `advanceBuildTool`(批量建筑工具, inGame) /
`teamsStats`(多队伍资源显示, inGame) / `coreItems`(队伍资源显示, inGame, autoHeight+resizable,
附加 showItem/…/showPower 4 行) / `waveInfo`(新波次信息显示, inGame, resizable) /
`controlGroup`(RTS编组面板, inGame, autoHeight+resizable) / `markAndShare`(标记与分享, inGame) /
`replay`(回放控制, replaying 时) / `broadOverlay`(服务器积分榜)。

### 2.7 渲染轮询直接读取的原版/ARC 键（RenderExt.init、NewToolTable 等）

`displayallmessage`(false)、`arcdrillmode`(false)、`mass_driver_line`(true)、
`mass_driver_line_interval`(40)、`blockBars`、`blockBars_mend`、`removeLogicLock`(每局重置 false)、
`minimap`/`effects`（原版键，NewToolTable 快捷钮切换）。

---

## 3. ArcOld 旧 ARC 设置（原版 SettingsTable API，29 项）

`Vars.ui.settings.addCategory("@settings.arc"=学术功能, Icon.star)`，6 个子分类：

| 子分类 (bundle category.arc*.name) | 项 (key → 类型/默认) |
|---|---|
| arcCgameview 游戏画面 | `hoveredTileInfo` F、`arcAlwaysTeamColor` F |
| arcCDisplayBlock 建筑显示 | `blockdisabled` F、`blockBars` F、`blockBars_mend` F、`arcdrillmode` F、`mass_driver_line` T、`mass_driver_line_interval` Sl 8-400 st4 def40、`mass_driver_line_color` Text "ff8c66" |
| arcAddTurretInfo 更多炮台属性 | `showTurretAmmo` F、`showTurretAmmoAmount` F、`turretShowRange` Sl 0-3 def0、`turretForceShowRange` F、`turretAlertRange` Sl 0-30 def0、`blockWeaponTargetLine` F、`blockWeaponTargetLineWhenIdle` F |
| arcAddUnitInfo 更多单位属性 | `unitHealthBar` F、`unitWeaponRange` Sl 0-30 def0(旧键unitAlertRange)、`unitWeaponRangeAlpha` Sl 0-100 def0(旧键unitweapon_range)、`unitWeaponTargetLine` F、`unitItemCarried` T、`unitLogicMoveLine` F、`unitLogicTimerBars` F、`arcBuildInfo` F、`alwaysShowUnitRTSAi` F、`rtsWoundUnit` Sl 0-100 st2 def0 |
| arcPlayerEffect 玩家炫酷特效 | `playerEffectColor` Text "ffd37f"、`unitTargetType` Sl 0-5 def0、`superUnitEffect` Sl 0-2 def0、`playerEffectCurStroke` Sl 1-30 def0 |
| arcWeakCheat 弱作弊功能 | `save_more_map` F、`overrideSkipWave` F、`playerNeedShooting` F |

旧键迁移机制：V2 项通过 `addFallbackName/addFallback` 一次性继承旧值（如 `damagePopup`←、
`unitHideDrawMinHealth`←、`githubMirror`←`githubAcceleration.enabled`、`arcQuickMsg*`←
`quickButtons.customButtons`、`blockInventoryWidth`←`additionInventoryColumns`(值-3)）。

---

## 4. 持久化与实时生效机制

1. **存储**：全部走 `Core.settings`（arc Settings → `settings.properties` 文件）。布尔/整数/字符串直接 put；
   复杂对象（WindowData、ListData、ProxyConfig）经 `JsonIO.writeBytes` UBJson → byte[] 存入同文件。
2. **读写 API**：`SettingsV2.ArcSetting` 懒加载（首 get 时读一次入 MemoryStore），set 时写回 Core.settings。
3. **非持久项**：`entityRender.unitHide` 用 `MemoryStore`（不写盘，重启回 false）；`ArcRadar.mobileRadar`
   为纯静态字段（无设置键）。
4. **实时生效**：三模式——
   - 每帧轮询：`RenderExt.init`/`LogicExt.init` 的 `Events.run(Trigger.update)` 把 `.get()` 同步到公共
     静态字段（renderSort、blockRenderLevel、hiddenItemTransparency…），渲染/逻辑层直接读静态字段；
   - 事件读取：DamagePopup.handleEvent、OverlayUI.Window.act 每帧 `data.changed()→rebuild()`；
   - Hooks.update 每帧：maxSchematicSize。
5. **脏检查**：`changed(key)` 用 Set.add 实现（false=已消费未变 / true=自上次检查后有变化），
   用于 `OverlayUI.Window.act`（changed→rebuild UI）、`backgrounds` 重载、UIEl 放置栏重建。

---

## 5. JS 现状差异矩阵（mdtx/settings.ts + tooltable.ts + overlayui.ts vs 上游）

### 5.1 结构对比

| 维度 | MindustryX (Java) | JS 移植现状 |
|---|---|---|
| 主设置菜单入口 | 设置菜单两个分类按钮：`[gold]MindustryX`(Icon.box) + `学术功能`(Icon.star) | **缺失**（dialogs.ts rebuildMenu L1366-1389 仅 7 个原版按钮；tooltable.ts 注释自认 handover 未完成）★Issue3 根因 |
| 第二入口 | quickTool 窗口齿轮 → Dialog("@settings") 非模态 ≤600×800 | ✅ 有（tooltable.ts showMindustryXSettings，含 pane/close/margin16/600×800 全对齐） |
| 设置表功能 | 搜索(4 字段匹配)+只看已修改+分类排序+帮助/重置按钮 | ✅ 搜索(仅 category+title 2 字段)/✅ onlyModified/✅ 分类排序/❌ 无帮助按钮/✅ 重置按钮 |
| 控件类型 | Check/Slider/Choose/Text/ListData/WindowSetting/默认值行 | Check✅ Slider❌(无滑条 UI，仅 IntPref)/Choose 仅 blockRenderLevel✅/Text❌/ListData❌/WindowSetting 简化版 |
| bundle | settingV2.*.name/.description + 分类 .category | mdtx.settings.*（自定键，文案已抄）；❌ 无 description |
| 键名 | 裸键（`damagePopup.enable`） | `mdtx.` 前缀（`mdtx.damagePopup`）——有意设计，记录映射即可 |
| 持久化 | Core.settings→settings.properties；UBJson 复杂对象 | localStorage(appSettings)；JSON。语义等价 |
| 默认值政策 | 上游逐项默认 | W20-A3 政策：移植功能默认 ON（4 处偏差见 5.2） |

### 5.2 已移植项的键/默认值差异（JS key ← Java key，默认值 JS vs Java）

| JS 键 | Java 键 | JS 默认 | Java 默认 | 备注 |
|---|---|---|---|---|
| mdtx.damagePopup | damagePopup.enable | true | **false** | W20 政策偏差 |
| mdtx.damagePopup.showHeal | damagePopup.showHeal | true | **false** | 同上 |
| mdtx.mouseInfo | gameUI.mouseInfo | true | **false** | 同上（demo） |
| mdtx.spawnerShow | gameUI.spawnerWaveDisplay | true | true | 仅键名不同 ✅ |
| mdtx.unitHide | entityRender.unitHide | false(持久) | false(**非持久 MemoryStore**) | 持久化语义差异：Java 重启重置 |
| mdtx.unitHideExcludePlayers | entityRender.unitHideExcludePlayers | true | true | ✅ |
| mdtx.unitHideMinHealth | entityRender.unitHideMinHealth | 0 | 0 | ✅（但 JS 无 slider UI、面板无此行） |
| mdtx.noBulletShow | entityRender.noBulletShow | false | false | ✅ |
| mdtx.blockRenderLevel | block.renderLevel | 2 | 2 | ✅ |
| mdtx.drawBars / drawBarsMend | blockBars / blockBars_mend | false | false | ✅（ArcOld 旧 API 键） |
| mdtx.healthBarMinHealth | block.healthBarMinHealth | 0 | 0 | ✅（面板无行、无 slider） |
| mdtx.unitHealthBar | unitHealthBar | false | false | ✅ |
| mdtx.radar | （无键，ArcRadar.mobileRadar 静态字段） | false | — | JS 自造键，语义=雷达开关 |
| mdtx.minimapExt | （无键，patch 0031 常开） | true | — | JS 自造键 |
| mdtx.coreItems.showItem/…×4 | coreItems.showItem/… | true | true | ✅ |
| mdtx.gameUI.overlayButton | gameUI.overlayButton | true | true | ✅ |

### 5.3 JS 设置面板行 vs 上游 V2 表（12 行 vs ~89 项）

JS 面板现有 12 行：damagePopup.enable/showHeal、entityRender.unitHide/unitHideExcludePlayers/noBulletShow、
gameUI.spawnerWaveDisplay/mouseInfo/overlayButton、block.renderLevel(Choose)、arc: blockBars/blockBarsMend/unitHealthBar。

**JS 端缺失、但其模块已移植、应补的行**（按上游分类）：
- entityRender.payloadPreview、entityRender.unitHideMinHealth(slider 0-4000/50)
- damagePopup.playerOnly、damagePopup.minHealth(slider 0-4000/50 def600)
- gameUI.announceRtsTake、gameUI.deadOverlay、gameUI.menuFloatText、gameUI.invertMapClick、gameUI.transportScan
- block.arcChoiceUiIcon、block.hiddenItem/overdriveZone/mendZoneTransparency(3 slider 0-100/2)、
  block.healthBarMinHealth(slider)、block.showOtherTeamState、block.logicDisplayNoBorder
- minimapSize(slider 40-400/10 def140)
- debug.renderSort

**模块本身未移植 → 对应设置整组缺**（需要记录到覆盖率矩阵，不要求本轮补）：
autoFill.*（4）、logicSupport.*（4）、githubAcceleration.*（5）、AutoUpdate.*（4）、collectMetrics、
replayRecord、worldCreator、terrainSchematic、block.rotateCanvas、block.editOtherBlock、
debug.reliableSync、debug.limitUpdate、additionInventoryColumns、staticShieldsBorder、allUnlocked、
noPlayerHitBox、arcTurretPlaceCheck/arcTurretPlacementItem、gameUI.itemSelectionHeight/Width、
gameUI.researchViewer、maxSchematicSize、autoSelectSchematic、gameUI.extendedCommandTable、
arcExtra.colorizedContent/backgroundPath/schematicShare/radarMode/radarSize、quickButtons.customButtons、
overlayUI 13 窗口设置、ArcOld 29 项（学术功能分类）。

### 5.4 WindowSetting 差异（overlayui.ts vs OverlayUI.kt）

| 上游 WindowData | JS WindowData | 状态 |
|---|---|---|
| enabled | enabled | ✅ |
| pinned | pinned | ✅ |
| center (Vec2) | cx/cy | ✅（等价） |
| size (resizable 窗口) | ❌ | 缺（JS 无可调大小窗口） |
| constraintX/Y（边缘吸附） | ❌ | 缺 |
| scale (0.2-3.0) | ❌ | 缺（JS 无窗口缩放滑条） |
| 存储格式 UBJson byte[] | JSON | 等价 |
| 窗口齿轮面板 addTools(帮助/重置) | 仅 settings 行 | 缺 |

JS 注册窗口 4 个（quickTool/mappingTool/coreItems/waveInfo）vs 上游 13 个
（缺 debug/auxiliaryTools/advanceBuildTool/teamsStats/controlGroup/markAndShare/replay/broadOverlay，
其中 teamsStats/controlgroup/auxiliary 模块 JS 已有 ts 但未接 OverlayUI 注册）。

### 5.5 主功能清单（模块级，覆盖率矩阵用）

上游 features/ 全量（+patches）：RenderExt、DamagePopup、TimeControl、ArcRadar、ArcOld(colorize/背景/
autotarget/oreAdsorption)、AutoFill、AutoUpdate、GithubAcceleration、InternalMods、LogicExt、
MarkerType+ShareFeature(标记分享)、MetricCollector、NewTransferScanMode、PicToMindustry、PingService、
ProtocolMap、ReplayController/ReplayData/ReplayWindow/ReplayManagerDialog、StatExt、UIExt(+Kt)、
Settings/SettingsV2、BindingExt(9 个 keybind)、DebugUtil、LogicSupport、MenuFloatLabel、
NewCoreItemsDisplay、OverlayUI(+AdsorptionSystem)、BroadOverlay、TeamsStatDisplay、WaveInfoDisplay、
ControlGroupTable、UnitFactoryDialog、ArcMessageDialog、ModsRecommendDialog、CommitsTable、
ContentSelectDialog、TeamSelectDialog、AuxiliaryTools、NewToolTable、AdvanceToolTable、AdvanceBuildTool、
draw/ArcUnits+ConstructSelect+PayloadDropHint、func/drawText+exportBlockData+focusLogicController。

JS 已有模块（19 ts）：auxiliary、controlgroups、coreitems、damagepopup、drawtext、minimapext、mouseinfo、
overlayui、radar、renderext、shiftreplace(=placeRouterReplacement keybind)、spawnshow(=spawnerWaveDisplay)、
teamsstats、timecontrol、tooltable、unitfactory(=UnitFactoryDialog)、waveinfo、settings、mdtx-bundle。
→ 未移植大项：AutoFill、AutoUpdate、GithubAcceleration、MetricCollector、Replay 系、Share/Marker、
PicToMindustry、PingService、ProtocolMap(强制加入)、StatExt、LogicSupport、NewTransferScanMode、
ArcOld ARC 旧设置组、AdvanceBuildTool、BroadOverlay、ModsRecommend/CommitsTable 等对话框。

---

## 6. 实现规格要点（Issue3 修复建议，优先级排序）

1. **P0 主设置菜单分类**：dialogs.ts rebuildMenu 追加两个按钮（走 mdtx 模式时）：
   `[gold]MindustryX`（Icon.box→visible(4)）与 `学术功能`（Icon.star→visible(5)），并把
   `buildSettingsTable()`（tooltable.ts 已有，需 export）填入对应 prefs 页——对应
   Settings.java L13 `ui.settings.getCategories().add(new SettingsCategory("@settings.category.settingV2",
   Icon.box, ...))` + SettingsMenuDialog patch 的 `visible(index).build()`。可复用
   showMindustryXSettings 的内容构建；ArcOld 分类可暂缓（29 项多为未移植功能）。
2. **P0 面板行补齐（模块已移植）**：按 §5.3 第一组补 16 行；slider 项需要为 IntPref 补
   Slider UI（Stack(slider, title+值) minWidth220 模式上游 SettingsV2.kt L262-281 已有范例）。
3. **P1 描述/帮助按钮**：Data.description（bundle `settingV2.*.description`）→ Icon.info →
   showInfo 浮窗；重置按钮 JS 已有。
4. **P1 默认值对齐决策**：与 W20-A3 政策冲突的 4 项（damagePopup/showHeal/mouseInfo 上游 false、
   JS true）——建议保留端口政策但把 `getDefault()` 改为上游默认（使"只看已修改"过滤与重置行为
   与上游一致），或明确记录偏差。
5. **P1 unitHide 持久化语义**：上游 MemoryStore 不写盘；JS 现持久。如需 1:1，改用内存变量
   （不 put localStorage）。
6. **P2 WindowSetting 补 scale**（0.2-3.0 step0.1 滑条，窗口 transform 缩放）与 size 字段；
   constraint 吸附为大项可后置。
7. **P2 搜索匹配字段**：补 setting.name 与 category.key 匹配（上游 L362-364 四字段）。
