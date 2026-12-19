/**
 * mdtx-bundle.ts — MindustryX mod strings (zh/en), 1:1 with upstream.
 *
 * Java sources: TinyLake/MindustryX
 *   - `assets/bundles/bundle-mdtx.properties` (zh, the upstream default)
 *     and `assets/bundles/bundle-mdtx_en.properties` (en) — the
 *     `settingV2.*` / `overlayUI.tips` / `mdtx.wave.*` keys, copied verbatim
 *     (markup included).
 *   - `src/mindustryX/bundles/UiTextBundle.kt` (zh `i(...)` inline strings)
 *     and `UiTextBundleEn.kt` L128-400 (`zhToEn` map) — every hardcoded UI
 *     string MindustryX shows (tooltips, window chrome, dialogs), with the
 *     official English translations.
 *
 * MindustryX keeps every user-visible string in its own bundles (AGENTS.md
 * "用户可见文案应走 bundle/资源文件"); this port cannot touch the game's
 * asset bundles (file ownership), so the same key→string table lives here
 * and resolves through the active game locale (bundle.getLocale(), zh* →
 * Chinese, else English — matching the upstream zh-default split).
 */
import { bundle } from '@/game/mindustry/core/bundles';

/** One string entry: [zh, en]. */
type MdtxEntry = readonly [string, string];

const STRINGS: Record<string, MdtxEntry> = {
  // -- OverlayUI (bundle overlayUI.tips + OverlayUI.kt/UIExtKt.kt i() texts) --
  'mdtx.overlay.tips': [
    '[gold]Tips:[]\n1. PC默认快捷键为Z，可在设置中修改。\n2. 面板锁定后可在游戏内显示。\n3. 并非所有面板需要锁定，左侧开关可当作折叠按钮。\n4. 面板锁定后内容区域保持不变，吸附会自动跟随。\n5. 手机可在窗口设置里面调整缩放，信息展示可以缩写，按钮可以放大。',
    '[gold]Tips:[]\n1. Default PC shortcut is Z, you can change it in settings.\n2. After locking the panel, it can be displayed in-game.\n3. Not all panels need to be locked, the left switch can be used as a collapse button.\n4. After locking, the content area remains unchanged, and will snap to the edge.\n5. On mobile, you can adjust zoom in window settings, information display can be abbreviated, buttons can be enlarged.',
  ],
  'mdtx.overlay.addPanel': ['添加面板', 'Add Panel'],
  'mdtx.overlay.notAvailable': ['当前不可用的面板:', 'Panels currently unavailable:'],
  // the built-in WindowSetting row buttons (OverlayUI.kt L91-96, UiTextBundle
  // "开关"/"锁定" → UiTextBundleEn L264 "Toggle" / L389 "Lock")
  'mdtx.overlay.enable': ['开关', 'Toggle'],
  'mdtx.overlay.lock': ['锁定', 'Lock'],
  // window titles — bundle settingV2.overlayUI.*.name
  'mdtx.overlayUI.quickTool': ['快速设置', 'Quick Settings'],
  'mdtx.overlayUI.mappingTool': ['作图工具箱', 'Mapping Toolbox'],
  'mdtx.overlayUI.coreItems': ['队伍资源显示', 'Team Resource Display'],
  'mdtx.overlayUI.waveInfo': ['新波次信息显示', 'New Wave Info Display'],
  // W25-B3 (G3) — the orphan-module window titles (bundle-mdtx.properties
  // L176/L180/L183; en L176/L180/L183)
  'mdtx.overlayUI.auxiliaryTools': ['辅助按钮', 'Auxiliary Buttons'],
  'mdtx.overlayUI.teamsStats': ['多队伍资源显示', 'Multi-team Resource Display'],
  'mdtx.overlayUI.controlGroup': ['RTS编组面板', 'RTS Control Group'],

  // -- AuxiliaryTools.java L44-65 button tooltips (i() → UiTextBundleEn) ---
  'mdtx.aux.minerAI': ['矿机AI', 'Miner AI'],
  'mdtx.aux.builderAI': ['重建AI', 'Builder AI'],
  'mdtx.aux.repairAI': ['修复AI', 'Repair AI'],
  'mdtx.aux.defenderAI': ['保护AI', 'Defender AI'],
  'mdtx.aux.queuePlans': ['在建造列表加入被摧毁建筑', 'Add destroyed buildings to build queue'],
  'mdtx.aux.autoFill': ['一键装填', 'Auto Fill'],
  'mdtx.aux.autotarget': ['自动攻击', 'Auto Attack'],
  'mdtx.aux.forceBoost': ['强制助推', 'Force Boost'],
  'mdtx.aux.detachCamera': ['视角脱离玩家', 'Detached camera'],
  // AuxiliaryTools.java L92-93 toggleState announce (UiTextBundle.kt L45)
  'mdtx.toggleState': ['{0}: {1}', '{0}: {1}'],
  'mdtx.off': ['关闭', 'Off'],
  'mdtx.on': ['开启', 'On'],
  // -- TeamsStatDisplay.kt L149-155 (UiTextBundleEn "添加队伍") ---------------
  'mdtx.teamsStats.addTeam': ['添加队伍', 'Add Team'],

  // -- NewToolTable.kt L39-73 button tooltips (i() → UiTextBundleEn) --------
  'mdtx.tool.blockRender': ['建筑显示', 'Block Rendering'],
  'mdtx.tool.unitShow': ['兵种显示', 'Unit Rendering'],
  'mdtx.tool.bulletShow': ['子弹显示', 'Bullet Rendering'],
  'mdtx.tool.effectsShow': ['特效显示', 'Effects Rendering'],
  'mdtx.tool.darknessShow': ['墙体阴影显示', 'Wall Shadow Rendering'],
  'mdtx.tool.minimapShow': ['小地图显示', 'Minimap'],
  'mdtx.tool.radar': ['雷达开关', 'Radar Toggle'],
  // the gear tooltip — NewToolTable.customButtons.title
  // (bundle settingV2.quickButtons.customButtons.name)
  'mdtx.tool.customButtons': ['自定义指令', 'Custom Commands'],

  // -- TimeControl.java L47-49/L69-86 (UiTextBundle + i()) -------------------
  'mdtx.speed.current': ['当前游戏速度：{0}倍', 'Current game speed: {0} times'],
  'mdtx.time.slow': ['将时间流速放慢到一半', 'Slow the flow of time to half'],
  'mdtx.time.fast': ['将时间流速加快到两倍', 'Speed up time to 2x'],
  'mdtx.time.pause': ['暂停时间', 'Pause time'],
  'mdtx.time.normal': ['恢复原速', 'Return to original speed'],
  'mdtx.time.fpsLock': ['帧率模拟', 'Frame rate simulation'],
  'mdtx.time.fpsRange': ['允许的范围：2~9999', 'Allowed range: 2~9999'],

  // -- AdvanceToolTable.kt L45/L131 (the mappingTool window) -----------------
  'mdtx.mapping.warning': ['警告：该页功能主要供单机作图使用', 'Single-player map tools only.'],
  'mdtx.mapping.hourglass': ['沙漏：', 'Hourglass:'],

  // -- WaveInfoDisplay.java L39-51 + patch 0060 (bundle mdtx.wave.*) --------
  'mdtx.wave.info': ['波次信息', 'Wave Info'],
  'mdtx.wave.reset': ['恢复当前波次', 'Restore current wave'],
  'mdtx.wave.jump': ['强制跳波', 'Force skip waves'],
  'mdtx.wave.jumpConfirm': [
    '[red]这是一个作弊功能[]\n快速跳转到目标波次(不刷兵)',
    '[red]This is a cheat feature[]\nJump to the target wave instantly (without spawning enemies)',
  ],
  'mdtx.wave.set': ['波次设定', 'Wave Settings'],
  'mdtx.wave.setLabel': ['设定查询波次', 'Set target wave'],
  'mdtx.wave.noEnemies': ['该波次没有敌人', 'There are no enemies in this wave'],
  // bundle mdtx.wave.legend / mdtx.wave.number (glyphs \uE86D \uE813 \uE810 \uE86E)
  'mdtx.wave.legend': [
    '\uE86D 为单位数量；\uE813 为单位血+盾；\uE810 为计算buff的血+盾；\uE86E 为预估DPS。在游戏中时会考虑地图出怪点数目',
    '\uE86D Unit count; \uE813 Unit HP+Shield; \uE810 HP+Shield with Buffs; \uE86E Estimated DPS. Spawn points are considered in-game.',
  ],
  'mdtx.wave.number': ['第[accent]{0}[]波', 'Wave [accent]{0}[]'],
  // bundle-mdtx.properties L316 mdtx.wave.loadMore
  'mdtx.wave.loadMore': ['加载更多波次', 'Load More Waves'],

  // -- SettingsV2 (bundle settingV2.*.name, category titles) ----------------
  'mdtx.settings.onlyModified': ['只看已修改的设置', 'Only show modified settings'],
  // bundle-mdtx.properties L64 settingV2.reset
  'mdtx.settings.reset': ['[red]恢复默认设置', '[red]Reset to Default'],
  // bundle-mdtx.properties L63 settings.category.settingV2 + Settings.java
  // L13 (the settings-menu category button) / L279 settings.arc (ArcOld's)
  'mdtx.settings.category.settingV2': ['[gold]MindustryX', '[gold]MindustryX'],
  'mdtx.settings.category.arc': ['学术功能', 'ARC Features'],
  'mdtx.settings.cat.entityRender': ['实体渲染相关', 'Entity Rendering'],
  'mdtx.settings.cat.gameUI': ['游戏界面', 'Game UI'],
  'mdtx.settings.cat.damagePopup': ['血量跳字(伤害跳字)', 'Health Popups (Damage Popups)'],
  'mdtx.settings.cat.block': ['建筑相关设置', 'Block Settings'],
  'mdtx.settings.cat.arc': ['学术功能', 'ARC Features'],
  // bundle-mdtx.properties L74/L147/L167/L191 — the new W25-B3 categories
  'mdtx.settings.cat.coreItems': ['队伍资源显示', 'Team Resource Display'],
  'mdtx.settings.cat.arcExtra': ['ARC-扩展功能', 'ARC - Extended Features'],
  'mdtx.settings.cat.debug': ['特殊设置(不保证稳定性)', 'Special Settings (Unstable)'],
  'mdtx.settings.cat.autoFill': ['快速装填', 'Quick Fill'],
  'mdtx.settings.entityRender.unitHide': ['隐藏单位', 'Hide Units'],
  'mdtx.settings.entityRender.unitHideExcludePlayers': ['始终显示玩家单位', 'Always Show Player Units'],
  'mdtx.settings.entityRender.unitHideMinHealth': ['隐藏低于指定血量单位', 'Hide Units Below Health Threshold'],
  'mdtx.settings.entityRender.noBulletShow': ['隐藏弹丸[grey]显著降低渲染(DW)开销', 'Hide Bullets [grey]Significantly reduces render (DW) cost'],
  'mdtx.settings.entityRender.payloadPreview': ['载荷拾起预览', 'Payload Pickup Preview'],
  'mdtx.settings.gameUI.spawnerWaveDisplay': ['出生点波次信息显示', 'Spawn Point Wave Info Display'],
  'mdtx.settings.gameUI.transportScan': ['物流扫描模式', 'Transport Scan Mode'],
  'mdtx.settings.gameUI.mouseInfo': ['显示鼠标坐标与距离', 'Display Mouse Info'],
  'mdtx.settings.gameUI.menuFloatText': ['首页浮动标语', 'Home Floating Text'],
  'mdtx.settings.gameUI.announceRtsTake': ['当其他人分走当前控制的单位时，消息提示', 'Notify When Controlled Unit Taken by Others'],
  'mdtx.settings.gameUI.deadOverlay': ['死亡时(观战)仍然显示界面 [orange]可能闪退', 'Show UI While Dead/Spectating [orange]May Crash'],
  'mdtx.settings.gameUI.deadOverlay.description': ['观战时仍然显示界面，方便查看信息，复制蓝图', 'Keeps UI visible for viewing info and copying blueprints during spectate'],
  'mdtx.settings.gameUI.invertMapClick': ['反转小地图的左右键点击', 'Invert Mini-map Clicks'],
  'mdtx.settings.gameUI.invertMapClick.description': ['反转后：左键拖动，右键打开', 'After invert: left-drag, right-open'],
  'mdtx.settings.gameUI.overlayButton': ['OverlayUI按钮[grey]推荐PC使用快捷键Z', 'OverlayUI Button [grey]PC recommended shortcut: Z'],
  'mdtx.settings.damagePopup.enable': ['开启血量跳字显示', 'Enable Health Popups'],
  'mdtx.settings.damagePopup.playerOnly': ['仅玩家自己的(包括控制的)', 'Player Only (Includes Controlled)'],
  'mdtx.settings.damagePopup.showHeal': ['回血跳字[grey](否则只显示伤害)', 'Show Heal Popups [grey](Otherwise Only Shows Damage)'],
  'mdtx.settings.damagePopup.minHealth': ['最低血量限制', 'Minimum Health Threshold'],
  'mdtx.settings.block.arcChoiceUiIcon': ['显示装卸|分类的物品图标', 'Show Unloader/Sorter Item Icons'],
  'mdtx.settings.block.hiddenItemTransparency': ['带桥/交叉器内物品的不透明度', 'Bridge/Junction Item Opacity'],
  'mdtx.settings.block.overdriveZoneTransparency': ['超速范围的不透明度', 'Overdrive Zone Opacity'],
  'mdtx.settings.block.mendZoneTransparency': ['修复范围的不透明度', 'Repair Zone Opacity'],
  'mdtx.settings.block.healthBarMinHealth': ['建筑血量显示最低血量', 'Minimum Building Health for HP Bar'],
  'mdtx.settings.block.renderLevel': ['建筑渲染等级', 'Block Render Level'],
  'mdtx.settings.block.showOtherTeamState': ['查看其他队伍建筑状态(只读)', 'View Other Team’s Building State (Read-Only)'],
  'mdtx.settings.block.logicDisplayNoBorder': ['去除显示屏边框', 'Remove Display Screen Border'],
  'mdtx.settings.minimapSize': ['小地图大小', 'Minimap Size'],
  'mdtx.settings.debug.renderSort': ['渲染排序', 'Render Sorting'],
  'mdtx.settings.debug.renderSort.description': [
    '渲染过程根据贴图排序\n多图集(Mod较多)情况下能够提升50%渲染性能，但可能造成渲染错误',
    'Sorts rendering by texture\nCan improve render performance by 50% in multi-atlas (mod-heavy) environments, but may cause artifacts',
  ],
  'mdtx.settings.arcExtra.radarMode': ['雷达扫描速度', 'Radar Scan Speed'],
  'mdtx.settings.arcExtra.radarSize': ['雷达大小', 'Radar Size'],
  // -- AutoFill settings rows (bundle settingV2.autoFill.*, AutoFill.kt L22-25) --
  'mdtx.autoFill.cooldown': ['操作冷却(ms)', 'Operation Cooldown (ms)'],
  'mdtx.autoFill.cooldown.description': ['过小的值可能导致被服务器踢出', 'Too small value may cause server kick'],
  'mdtx.autoFill.minFill': ['最小装填个数', 'Minimum Fill Amount'],
  'mdtx.autoFill.fillStorageBlock': ['允许往容器/仓库内填充', 'Allow Fill into Container/Vault'],
  'mdtx.autoFill.fillDistribution': ['允许往塑钢/桥中填充', 'Allow Fill into Plastanium Conveyor/Bridge'],
  // old ARC settings shown by MindustryX (bundle setting.*.name)
  'mdtx.settings.blockBars': ['建筑属性', 'Building Attributes'],
  'mdtx.settings.blockBarsMend': ['修复：进度条', 'Repair: Progress Bar'],
  'mdtx.settings.unitHealthBar': ['单位属性', 'Unit Attributes'],
  // the ArcOld subcategory headers (bundle category.arc*.name, L235-244)
  'mdtx.arc.category.arcCDisplayBlock': ['建筑显示', 'Building Display'],
  'mdtx.arc.category.arcAddUnitInfo': ['更多单位属性', 'More Unit Attributes'],

  // -- SliderPref value labels (VarsX.bundle UiTextBundle.kt L114-141) ------
  // hpOrOff: "{v}[red]HP" / 全部显示
  'mdtx.label.hp': ['{0}[red]HP', '{0}[red]HP'],
  'mdtx.label.showAll': ['全部显示', 'Show all'],
  // percentOrOff
  'mdtx.label.percent': ['{0}%', '{0}%'],
  // tilesOrOff (ArcOld sliders)
  'mdtx.label.tiles': ['{0}格', '{0} tiles'],
  // 关闭 (radarSpeedMode 0 / percentOrOff 0)
  'mdtx.label.off': ['关闭', 'Off'],
  // radarSpeedMode: 30 → 瞬间完成; else "x{v}倍搜索速度"
  'mdtx.label.radarSpeedInstant': ['瞬间完成', 'Instant'],
  'mdtx.label.radarSpeed': ['[lightgray]x[white]{0}倍搜索速度', '[lightgray]x[white]{0}x scan speed'],
  // radarSizeMode: 0 → 固定大小; else "x{v}倍"
  'mdtx.label.radarSizeFixed': ['固定大小', 'Fixed size'],
  'mdtx.label.radarSize': ['[lightgray]x[white]{0}倍', '[lightgray]x[white]{0}x'],

  // -- RenderExt.java L80 ChoosePref block.renderLevel values ----------------
  'mdtx.blockLevel.0': ['隐藏全部建筑', 'Hide all buildings'],
  'mdtx.blockLevel.1': ['只显示建筑状态', 'Show building status only'],
  'mdtx.blockLevel.2': ['全部显示', 'Show all'],

  // -- NewCoreItemsDisplay window settings (bundle settingV2.coreItems.*) ----
  'mdtx.coreItems.showItem': ['显示核心物品', 'Show Core Items'],
  'mdtx.coreItems.showUnit': ['显示单位数量', 'Show Unit Count'],
  'mdtx.coreItems.showPlan': ['显示建筑中数量', 'Show Building Count'],
  'mdtx.coreItems.showPower': ['显示电网信息', 'Show Power Grid Info'],

  // -- ArcSpawnerShow.java (countdown label) ----------------------------------
  'mdtx.spawner.ground': ['地面', 'ground'],
  'mdtx.spawner.air': ['空军', 'air'],
  // -- RenderExt.drawMouseInfo L333-342 (UiTextBundle.coordinateDistance) ----
  'mdtx.mouse.info': ['{0},{1}\n距离: {2}', '{0},{1}\nDistance: {2}'],
  // -- ArcRadar.java L88 (UiTextBundleEn ">> 雷达扫描中 <<") ------------------
  'mdtx.radar.scanning': ['>> 雷达扫描中 <<', '>> Radar Scanning <<'],
  // -- NewCoreItemsDisplay.java (bar.powerbalance / bar.powerstored) ---------
  'mdtx.power.balance': ['电力余额: {0}', 'Power balance: {0}'],
  'mdtx.power.stored': ['电力储备: {0} / {1}', 'Power stored: {0} / {1}'],
  // -- Hooks.java updateTitle (UiTextBundle.kt L32-33 / UiTextBundleEn.kt L26-27) --
  // zh: "MindustryX | 版本号 $version | mod启用$enabledMods/$totalMods | ${width}x$height"
  'mdtx.windowTitle': [
    'MindustryX | 版本号 {0} | mod启用{1}/{2} | {3}x{4}',
    'MindustryX | Version {0} | mods enabled {1}/{2} | {3}x{4}',
  ],
  // -- ContentSelectDialog.java L26 "@contentSelector" (bundle-mdtx.properties
  //    L9: contentSelector = 选择内容 / Select Content) -----------------------
  'mdtx.contentSelect': ['选择内容', 'Select Content'],
  // -- UnitFactoryDialog.java i() inline strings (UiTextBundle → UiTextBundleEn
  //    L154-427; the W23-F port referenced mdtx.factory.* keys that were never
  //    added — mdt() fell back to raw keys) -----------------------------------
  'mdtx.factory.title': ['单位工厂', 'Unit Factory'],
  'mdtx.factory.reset': ['重置', 'Reset'],
  'mdtx.factory.spawn': ['[orange]生成！', '[orange]spawned!'],
  'mdtx.factory.randDst': ['生成范围：', 'Spawn range:'],
  'mdtx.factory.randDstTip': [
    '在目标点附近的这个范围内随机生成',
    'Randomly generated within this range near the target point',
  ],
  'mdtx.factory.tiles': ['格', 'tiles'],
  'mdtx.factory.pos': ['生成位置:', 'Spawn location:'],
  'mdtx.factory.pickCoord': ['[green]点击屏幕采集坐标', '[green]Tap the screen to capture coordinates'],
  'mdtx.factory.backClick': ['[green]点击屏幕返回', '[green]Click the screen to return'],
  'mdtx.factory.count': ['生成数量:', 'Generate quantity:'],
  'mdtx.factory.flying': ['飞行模式', 'Flight mode'],
  'mdtx.factory.flyingTip': ['[orange]生成的单位会飞起来', '[orange]spawns units that fly'],
  'mdtx.factory.health': ['[red]血量：', '[red]HP:'],
  'mdtx.factory.shield': ['[yellow]护盾：', '[yellow]Shield:'],
  'mdtx.factory.rotation': ['朝向', 'Rotation:'],
  'mdtx.factory.items': ['携带物品:', 'Carried item:'],
  'mdtx.factory.team': ['生成队伍:', 'Spawn Team:'],
  'mdtx.factory.teamId': ['队伍ID:', 'Team ID:'],
  'mdtx.factory.vanilla': ['原版', 'Vanilla'],
  'mdtx.factory.statusPermanent': ['<永久状态>', '<Permanent Status>'],
  'mdtx.factory.statusReactive': ['<瞬间状态>', '<Temporary State>'],
  'mdtx.factory.seconds': ['秒', 'sec'],
  // VarsX.bundle.copiedSuccessfully(text) — UiTextBundle.kt L104 / En.kt L77
  'mdtx.factory.copied': ['复制成功:{0}', 'Copied successfully:{0}'],
  // the effect-info stat rows — Java L458-481 / L593-621 markup strings
  'mdtx.factory.stat.health': ['[red]伤害', '[red]Damage'],
  'mdtx.factory.stat.hp': ['[acid]血量', '[acid]HP'],
  'mdtx.factory.stat.damage': ['[red]伤害', '[red]Damage'],
  'mdtx.factory.stat.speed': ['[cyan]移速', '[cyan]Movement speed'],
  'mdtx.factory.stat.reload': ['[violet]攻速', '[violet]Attack speed'],
  'mdtx.factory.stat.build': ['[accent]建速', '[accent]Build Speed'],
  'mdtx.factory.stat.drag': ['[purple]阻力', '[purple]Resistance'],
  'mdtx.factory.stat.armor': ['[teal]装甲', '[teal]Armor'],
  // -- TeamSelectDialog.java (队伍选择器 + VarsX.bundle.teamRange) ----------
  //    UiTextBundleEn.kt L418 "队伍选择器" / UiTextBundle.kt L103 teamRange
  'mdtx.teamSelect': ['队伍选择器', 'Team selector'],
  'mdtx.teamRange': ['队伍：{0}~{1}', 'Team: {0}~{1}'],
  // -- AdvanceToolTable.kt L47-133 the 单位/队伍/建筑/规则 section strings ---
  'mdtx.advance.unit': ['单位：', 'Unit:'],
  'mdtx.advance.fillCore': ['填满核心的所有资源', 'Fill the core with all resources'],
  'mdtx.advance.clearCore': ['清空核心的所有资源', 'Clear all resources in the core'],
  'mdtx.advance.clone': ['克隆', 'Clone'],
  'mdtx.advance.suicide': ['自杀', 'Suicide'],
  'mdtx.advance.unitFactoryX': ['单位工厂-X', 'Unit Factory-X'],
  'mdtx.advance.cannotClone': [
    '当前单位不能克隆：会生成非法单位并导致崩溃',
    'Cannot clone the current unit: this would create an invalid unit and crash the game.',
  ],
  'mdtx.advance.team': ['队伍：', 'Team:'],
  'mdtx.advance.moreTeams': ['更多队伍选择', 'More team options'],
  'mdtx.advance.block': ['建筑：', 'Building:'],
  'mdtx.advance.godMode': ['创世神', 'World Creator'],
  'mdtx.advance.unlockAll': ['解禁', 'Unlock all'],
  'mdtx.advance.unlockAllTip': ['显示并允许建造所有物品', 'Show and allow building all items'],
  'mdtx.advance.terrainSchematic': ['地形蓝图', 'Terrain Schematic'],
  'mdtx.advance.instantBuild': ['瞬间完成', 'Instant build'],
  'mdtx.advance.cannotBuild': ['[red]当前单位不可建筑', '[red]Current unit cannot build'],
  'mdtx.advance.rules': ['规则：', 'Rules:'],
  'mdtx.advance.infiniteAmmo': ['无限火力', 'Infinite ammo'],
  'mdtx.advance.infiniteAmmoTip': ['开关自己队的无限火力', 'Toggle infinite ammo for your own team'],
  'mdtx.advance.editor': ['编辑器', 'Editor'],
  'mdtx.advance.sandbox': ['沙盒', 'Sandbox'],
  // -- generic ----------------------------------------------------------------
  'mdtx.activated': ['[accent]MindustryX[] 客户端增强已启用', '[accent]MindustryX[] client enhancements enabled'],
};

/** VarsX.version — upstream reads assets/mod.hjson `version: "1.0-dev"` at init
 * (VarsX.kt L38-46); the port ships the same released value. */
export const MDTX_VERSION = '1.0-dev';

/** i18n lookup: zh for any zh* locale, en otherwise (upstream default = zh). */
export function mdt(key: string, ...args: (string | number)[]): string {
  const entry = STRINGS[key];
  if (entry === undefined) return key;
  let pattern: string;
  try {
    pattern = bundle.getLocale().startsWith('zh') ? entry[0] : entry[1];
  } catch {
    pattern = entry[1];
  }
  if (args.length > 0) {
    // bundleFormat semantics ({0}.. placeholders, upstream bundle.format)
    for (let i = 0; i < args.length; i++) {
      pattern = pattern.split(`{${i}}`).join(String(args[i]));
    }
  }
  return pattern;
}
