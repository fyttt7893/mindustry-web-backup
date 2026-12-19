/**
 * tooltable.ts — port of the MindustryX NewToolTable (the quickTool window).
 *
 * Java sources: TinyLake/MindustryX
 *   - `src/mindustryX/features/ui/toolTable/NewToolTable.kt` L31-104 — the
 *     quick settings grid: a Table with `Styles.black6` background holding a
 *     GridTable whose buttons are `Vars.iconLarge`-sized. Upstream order
 *     L39-73: 信/S/观/版/雾/法/扫 (multiplayer chat commands — not ported),
 *     then the render toggles 块/兵/弹/效/墙 + `${Iconc.map}` minimap +
 *     `${Iconc.blockRadar}` radar; L75-101 the custom-buttons row with the
 *     `${Iconc.settings}` gear opening `Dialog("@settings")` filled by
 *     `SettingsV2.buildSettingsTable` (non-modal, centered, margin 16,
 *     ≤600×800). Only the ported features' buttons are present (the W20
 *     feature selection); every button keeps its upstream icon glyph,
 *     tooltip and checked-semantics:
 *       · 块 (建筑显示) checked `blockRenderLevel > 0`, click cycles
 *         blockRenderLevel0 (+1 mod 3, RenderExt.java L80 / SettingsV2.kt
 *         L286-288),
 *       · 兵 (兵种显示) checked `!unitHide`, click `unitHide.toggle()`,
 *       · 弹 (子弹显示) checked `!noBulletShow`, click `noBulletShow.toggle()`,
 *       · 效 (特效显示) checked `renderer.enableEffects`, click toggles the
 *         vanilla "effects" setting and pushes it to the renderer,
 *       · 墙 (墙体阴影显示) checked `Vars.enableDarkness`, click flips it,
 *       · `${Iconc.blockRadar}` (雷达开关) plain button → ArcRadar toggle.
 *   - `src/mindustryX/features/SettingsV2.kt` L130-386 — the settings dialog
 *     content: search field + Icon.filter "only modified" toggle, categories
 *     (accent title + 3px underline) with CheckPref checkboxes, reset
 *     buttons (L152-155) and the ChoosePref slider row (L262-289).
 *   - `src/mindustryX/features/ui/toolTable/AdvanceToolTable.kt` L34-133 —
 *     the mappingTool window: warning line + the 单位 section (L47-73 —
 *     fill/clear core, suicide + 单位工厂-X entry; the Payload-IO 克隆
 *     button is not portable, no unit payloads in this port) + the 队伍
 *     section (L75-87 — base-team toggles + the "+" TeamSelectDialog button,
 *     teamselect.ts) + the 沙漏 row holding TimeControl.draw (L131-132);
 *     the 建筑/规则 cheat sections (LogicExt/VarsX/CustomRulesDialog
 *     dependencies) are still not ported — W20 decision.
 *
 * Deviations (documented):
 *   - The vanilla "minimap" toggle button (`${Iconc.map}`, kt L56) is not
 *     ported: this port's HUD minimap has no `Core.settings.minimap`
 *     visibility wiring (mindustry/ui/hud.ts, another agent's file) —
 *     handover item.
 *   - Custom quick-buttons (quickButtons.customButtons — chat/script macros)
 *     are not ported (multiplayer); the gear row shows the settings gear
 *     only, with the upstream 自定义指令 tooltip (kt L100).
 *   - W25-B3 (Issue 3): the vanilla settings-menu "MindustryX" category
 *     (patch 0022-HC-Settings, settings.category.settingV2) is now wired in
 *     mindustry/ui/dialogs.ts through buildMindustryXSettingsTable() exported
 *     below — the earlier handover note is resolved.
 *   - W25-B3: the V2 dialog rows cover the ported subset of upstream
 *     SettingsV2.ALL (the 16 "module ported, row missing" rows from the
 *     A5 spec + the coreItems/autoFill/arcExtra radar module rows). Rows whose
 *     behavior module is not yet ported (payloadPreview, transportScan,
 *     menuFloatText, announceRtsTake, deadOverlay, invertMapClick,
 *     renderSort, arcChoiceUiIcon, the three transparency sliders,
 *     showOtherTeamState, logicDisplayNoBorder, minimapSize) persist their
 *     value and light up when the module lands (A5 §5.3 second group —
 *     recorded in the module headers); upstream default values kept.
 */
import { Table } from '@/game/arc/scene/table';
import { CheckBox, Slider } from '@/game/arc/scene/widgets';
import { Dialog } from '@/game/arc/scene/dialog';
import { Core } from '@/game/core';
import { Color } from '@/game/arc/graphics/color';
import { Vars, appSettings } from '@/game/mindustry/core/vars';
import { Team } from '@/game/mindustry/core/teams';
import { content, ContentType } from '@/game/mindustry/core/content';
import { renderer } from '@/game/mindustry/graphics/renderer';
import * as blockrenderer from '@/game/mindustry/graphics/blockrenderer';
import { Styles, Pal } from '@/game/mindustry/ui/styles';
import { Icon, getUnicodeStr } from '@/game/mindustry/ui/icons';
import { UI, labelStyle } from '@/game/mindustry/ui/ui';
import { SettingsTable } from '@/game/mindustry/ui/dialogs';
import { mdt } from './mdtx-bundle';
import { GridTable, overlayButtonPref } from './overlayui';
import { showUnitFactoryDialog } from './unitfactory';
import { pickOneTeam } from './teamselect';
import type { Unit } from '@/game/mindustry/entities/unit';
import type { Item } from '@/game/mindustry/type/types';
import type { ItemModule } from '@/game/mindustry/type/types';
import {
  unitHidePref, noBulletShowPref, blockRenderLevelPref,
  damagePopupPref, healPopupPref, spawnerShowPref, mouseInfoPref,
  unitHideExcludePlayersPref, drawBarsPref, drawBarsMendPref,
  unitHealthBarPref, radarPref, unitHideMinHealthPref,
  healthBarMinHealthPref, type CheckPref, type IntPref,
} from './settings';
import {
  damagePopupPlayerOnlyPref, damagePopupMinHealthPref, payloadPreviewPref,
  transportScanPref, menuFloatTextPref, announceRtsTakePref, deadOverlayPref,
  invertMapClickPref, renderSortPref, arcChoiceUiIconPref,
  hiddenItemTransparencyPref, overdriveZoneTransparencyPref,
  mendZoneTransparencyPref, showOtherTeamStatePref, logicDisplayNoBorderPref,
  minimapSizePref, radarModePref, radarSizePref,
  coreItemsShowItemPref, coreItemsShowUnitPref, coreItemsShowPlanPref,
  coreItemsShowPowerPref,
} from './settings';
import {
  autoFillCooldown, autoFillMinFill, autoFillFillStorageBlock,
  autoFillFillDistribution,
} from './auxiliary';
import { drawTimeControl } from './timecontrol';

/** Vars.java L139: iconLarge = 8*5, iconMed = 8*4 (Scl.scl() is 1 on web). */
const iconLarge = 8 * 5;
const iconMed = 8 * 4;

/** `${Iconc.settings}` (icons.properties 59388=settings|icon-settings). */
const settingsGlyph = '\uE87C';
/** `${Iconc.blockRadar}` (icons.properties 63149=radar|block-radar-ui). */
const radarGlyph = '\uF6ED';

// ---------------------------------------------------------------------------
// the settings dialog (SettingsV2.buildSettingsTable, NewToolTable.kt L82-99)
// ---------------------------------------------------------------------------

/** One SettingsV2 row: name/category/title + buildUI + modified (SettingsV2.Data). */
interface SettingRow {
  /** SettingsV2.Data.name — the upstream setting key (search field, kt L362-364). */
  name: string;
  /** SettingsV2 Data.category — the name up to the first dot (kt L161); '' = no header. */
  category: string;
  /** Data.title — bundle settingV2.<name>.name (kt L162). */
  title: string;
  /** Data.description — bundle settingV2.<name>.description (kt L163), null = none. */
  description: string | null;
  /** Data.buildUI() — the row element. */
  build(table: Table): void;
  /** Data.modified — `get() != default` (the onlyModified filter, kt L180). */
  modified(): boolean;
}

/** SettingsV2.addResetButton (SettingsV2.kt L152-155): Icon.undo, disabled
 * while at the default, tooltip "@settingV2.reset". */
function resetButton(t: Table, reset: () => void, disabled: () => boolean): void {
  const cell = t.button(Icon.undo, Styles.clearNonei, reset)
    .fillY().padLeft(8).tooltip(mdt('mdtx.settings.reset'));
  cell.get().setDisabled(disabled);
}

/** SettingsV2.addHelpButton (SettingsV2.kt L106-109): Icon.info →
 * showInfo(description) + tooltip. */
function helpButton(t: Table, help: string): void {
  t.button(Icon.info, Styles.clearNonei, () => UI.showInfo(help))
    .fillY().padLeft(8).tooltip(help);
}

/** Data.addTools (SettingsV2.kt L175-180): help (when a description exists)
 * + the reset button. */
function addTools(t: Table, description: string | null, reset: () => void, atDefault: () => boolean): void {
  if (description != null) helpButton(t, description);
  resetButton(t, reset, atDefault);
}

/** Strings.autoFixed (arc Strings.kt — max 1 decimal, trailing zeros dropped). */
function autoFixed(value: number, maxDecimals: number): string {
  const fixed = value.toFixed(maxDecimals);
  return fixed.replace(/\.?0+$/, '') || '0';
}

// -- SliderPref value label maps (VarsX.bundle UiTextBundle.kt L114-141) ------

/** VarsX.bundle.hpOrAll: "{v}[red]HP" / 全部显示 (block.healthBarMinHealth). */
function hpOrAll(v: number): string {
  return v > 0 ? mdt('mdtx.label.hp', v) : mdt('mdtx.label.showAll');
}

/** DamagePopup.java L45 label: `v + "[red]HP"` (no "all" alias — raw number). */
function hpRaw(v: number): string {
  return mdt('mdtx.label.hp', v);
}

/** VarsX.bundle.percentOrOff: "{v}%" / 关闭 (the three transparency sliders). */
function percentOrOff(v: number): string {
  return v > 0 ? mdt('mdtx.label.percent', v) : mdt('mdtx.label.off');
}

/** VarsX.bundle.radarSpeedMode (ArcRadar.java L79 labelMap): 30 → 瞬间完成,
 * else "x{v*0.2}倍搜索速度". */
function radarSpeedMode(v: number): string {
  if (v === 30) return mdt('mdtx.label.radarSpeedInstant');
  return mdt('mdtx.label.radarSpeed', autoFixed(v * 0.2, 1));
}

/** VarsX.bundle.radarSizeMode (ArcRadar.java L80 labelMap): 0 → 固定大小,
 * else "x{v*0.1}倍". */
function radarSizeMode(v: number): string {
  if (v === 0) return mdt('mdtx.label.radarSizeFixed');
  return mdt('mdtx.label.radarSize', autoFixed(v * 0.1, 1));
}

/** The plain Int labelMap (SettingsV2.SliderPref default `{ it.toString() }`). */
function plainNumber(v: number): string {
  return String(v);
}

/** SettingsV2.CheckPref.UI (SettingsV2.kt L231-246): a CheckBox row. */
function checkRow(
  name: string, category: string, titleKey: string, pref: CheckPref,
  descriptionKey?: string,
): SettingRow {
  const title = mdt(titleKey);
  const description = descriptionKey != null ? mdt(descriptionKey) : null;
  return {
    name,
    category,
    title,
    description,
    modified: () => pref.get() !== pref.getDefault(),
    build(t: Table): void {
      const box = new CheckBox(title);
      box.changed(() => pref.set(box.isChecked));
      box.update(() => box.setChecked(pref.get()));
      t.add(box);
      t.add().expandX();
      addTools(t, description, () => pref.set(pref.getDefault()), () => pref.get() === pref.getDefault());
    },
  };
}

/**
 * SettingsV2.SliderPref.UI (SettingsV2.kt L262-281): Stack(slider, content)
 * where content = title (outlineLabel, left, growX, wrap) + the labelMap value
 * (outlineLabel, padLeft 10, right) laid over the slider band; the row adds
 * the stack minWidth 220 growX + addTools. set() coerces into [min, max].
 */
function sliderRow(
  name: string, category: string, titleKey: string, pref: IntPref,
  min: number, max: number, step: number,
  labelMap: (v: number) => string, descriptionKey?: string,
): SettingRow {
  const title = mdt(titleKey);
  const description = descriptionKey != null ? mdt(descriptionKey) : null;
  return {
    name,
    category,
    title,
    description,
    modified: () => pref.get() !== pref.getDefault(),
    build(t: Table): void {
      const slider = new Slider(min, max, step, false);
      slider.setValue(pref.get(), false);
      slider.moved((v) => pref.set(Math.max(min, Math.min(max, Math.trunc(v)))));
      slider.update(() => slider.setValue(pref.get(), false));

      const content = new Table();
      content.touchable = 'disabled';
      labelStyle(content.add(title).left().growX().wrap(), Styles.outlineLabel);
      const valueCell = content.label(() => labelMap(pref.get()));
      labelStyle(valueCell, Styles.outlineLabel);
      valueCell.padLeft(10).right();

      t.stack(slider, content).minWidth(220).growX();
      addTools(t, description, () => pref.set(pref.getDefault()), () => pref.get() === pref.getDefault());
    },
  };
}

/** SettingsV2.ChoosePref (kt L283-289): a SliderPref whose labelMap returns
 * the value NAMES (block.renderLevel's 隐藏全部建筑/只显示建筑状态/全部显示). */
function chooseRow(
  name: string, category: string, titleKey: string, pref: IntPref,
  values: string[], valueKey: (v: number) => string,
): SettingRow {
  const title = mdt(titleKey);
  return {
    name,
    category,
    title,
    description: null,
    modified: () => pref.get() !== pref.getDefault(),
    build(t: Table): void {
      const slider = new Slider(0, values.length - 1, 1, false);
      slider.setValue(pref.get(), false);
      slider.moved((v) => pref.set(Math.trunc(v)));
      slider.update(() => slider.setValue(pref.get(), false));

      const content = new Table();
      content.touchable = 'disabled';
      labelStyle(content.add(title).left().growX().wrap(), Styles.outlineLabel);
      const valueCell = content.label(() => valueKey(pref.get()));
      labelStyle(valueCell, Styles.outlineLabel);
      valueCell.padLeft(10).right();

      t.stack(slider, content).minWidth(220).growX();
      resetButton(t, () => pref.set(pref.getDefault()), () => pref.get() === pref.getDefault());
    },
  };
}

/** The ported SettingsV2.ALL subset (upstream key per row in the comments,
 * per-file declaration order; grouped by category + sorted by key in
 * buildSettingsTable, kt L370-374). */
function settingRows(): SettingRow[] {
  return [
    // VarsX.kt L64 minimapSize — dot-less name → category "" (no header, kt L335-336)
    sliderRow('minimapSize', '', 'mdtx.settings.minimapSize', minimapSizePref,
      40, 400, 10, plainNumber),
    // DamagePopup.java L41-45
    checkRow('damagePopup.enable', 'damagePopup', 'mdtx.settings.damagePopup.enable', damagePopupPref),
    checkRow('damagePopup.playerOnly', 'damagePopup', 'mdtx.settings.damagePopup.playerOnly', damagePopupPlayerOnlyPref),
    checkRow('damagePopup.showHeal', 'damagePopup', 'mdtx.settings.damagePopup.showHeal', healPopupPref),
    sliderRow('damagePopup.minHealth', 'damagePopup', 'mdtx.settings.damagePopup.minHealth',
      damagePopupMinHealthPref, 0, 4000, 50, hpRaw),
    // RenderExt.java L61-66
    checkRow('entityRender.noBulletShow', 'entityRender', 'mdtx.settings.entityRender.noBulletShow', noBulletShowPref),
    checkRow('entityRender.payloadPreview', 'entityRender', 'mdtx.settings.entityRender.payloadPreview', payloadPreviewPref),
    checkRow('entityRender.unitHide', 'entityRender', 'mdtx.settings.entityRender.unitHide', unitHidePref),
    checkRow('entityRender.unitHideExcludePlayers', 'entityRender', 'mdtx.settings.entityRender.unitHideExcludePlayers', unitHideExcludePlayersPref),
    sliderRow('entityRender.unitHideMinHealth', 'entityRender', 'mdtx.settings.entityRender.unitHideMinHealth',
      unitHideMinHealthPref, 0, 4000, 50, hpRaw),
    // RenderExt.java L67-72 + OverlayUI.kt L451 (gameUI)
    checkRow('gameUI.spawnerWaveDisplay', 'gameUI', 'mdtx.settings.gameUI.spawnerWaveDisplay', spawnerShowPref),
    checkRow('gameUI.transportScan', 'gameUI', 'mdtx.settings.gameUI.transportScan', transportScanPref),
    checkRow('gameUI.mouseInfo', 'gameUI', 'mdtx.settings.gameUI.mouseInfo', mouseInfoPref),
    checkRow('gameUI.menuFloatText', 'gameUI', 'mdtx.settings.gameUI.menuFloatText', menuFloatTextPref),
    checkRow('gameUI.announceRtsTake', 'gameUI', 'mdtx.settings.gameUI.announceRtsTake', announceRtsTakePref),
    checkRow('gameUI.deadOverlay', 'gameUI', 'mdtx.settings.gameUI.deadOverlay', deadOverlayPref,
      'mdtx.settings.gameUI.deadOverlay.description'),
    checkRow('gameUI.invertMapClick', 'gameUI', 'mdtx.settings.gameUI.invertMapClick', invertMapClickPref,
      'mdtx.settings.gameUI.invertMapClick.description'),
    checkRow('gameUI.overlayButton', 'gameUI', 'mdtx.settings.gameUI.overlayButton', overlayButtonPref),
    // RenderExt.java L73-83 (block)
    checkRow('block.arcChoiceUiIcon', 'block', 'mdtx.settings.block.arcChoiceUiIcon', arcChoiceUiIconPref),
    sliderRow('block.hiddenItemTransparency', 'block', 'mdtx.settings.block.hiddenItemTransparency',
      hiddenItemTransparencyPref, 0, 100, 2, percentOrOff),
    sliderRow('block.overdriveZoneTransparency', 'block', 'mdtx.settings.block.overdriveZoneTransparency',
      overdriveZoneTransparencyPref, 0, 100, 2, percentOrOff),
    sliderRow('block.mendZoneTransparency', 'block', 'mdtx.settings.block.mendZoneTransparency',
      mendZoneTransparencyPref, 0, 100, 2, percentOrOff),
    sliderRow('block.healthBarMinHealth', 'block', 'mdtx.settings.block.healthBarMinHealth',
      healthBarMinHealthPref, 0, 4000, 50, hpOrAll),
    chooseRow('block.renderLevel', 'block', 'mdtx.settings.block.renderLevel', blockRenderLevelPref,
      [mdt('mdtx.blockLevel.0'), mdt('mdtx.blockLevel.1'), mdt('mdtx.blockLevel.2')] as string[],
      (v) => mdt(`mdtx.blockLevel.${v}`)),
    checkRow('block.showOtherTeamState', 'block', 'mdtx.settings.block.showOtherTeamState', showOtherTeamStatePref),
    checkRow('block.logicDisplayNoBorder', 'block', 'mdtx.settings.block.logicDisplayNoBorder', logicDisplayNoBorderPref),
    // RenderExt.java L73 (debug)
    checkRow('debug.renderSort', 'debug', 'mdtx.settings.debug.renderSort', renderSortPref,
      'mdtx.settings.debug.renderSort.description'),
    // NewCoreItemsDisplay.java L53-56 (coreItems)
    checkRow('coreItems.showItem', 'coreItems', 'mdtx.coreItems.showItem', coreItemsShowItemPref),
    checkRow('coreItems.showUnit', 'coreItems', 'mdtx.coreItems.showUnit', coreItemsShowUnitPref),
    checkRow('coreItems.showPlan', 'coreItems', 'mdtx.coreItems.showPlan', coreItemsShowPlanPref),
    checkRow('coreItems.showPower', 'coreItems', 'mdtx.coreItems.showPower', coreItemsShowPowerPref),
    // AutoFill.kt L22-25 (autoFill)
    sliderRow('autoFill.cooldown', 'autoFill', 'mdtx.autoFill.cooldown', autoFillCooldown,
      0, 3000, 100, plainNumber, 'mdtx.autoFill.cooldown.description'),
    sliderRow('autoFill.minFill', 'autoFill', 'mdtx.autoFill.minFill', autoFillMinFill,
      1, 20, 1, plainNumber),
    checkRow('autoFill.fillStorageBlock', 'autoFill', 'mdtx.autoFill.fillStorageBlock', autoFillFillStorageBlock),
    checkRow('autoFill.fillDistribution', 'autoFill', 'mdtx.autoFill.fillDistribution', autoFillFillDistribution),
    // ArcRadar.java L79-80 (arcExtra)
    sliderRow('arcExtra.radarMode', 'arcExtra', 'mdtx.settings.arcExtra.radarMode', radarModePref,
      1, 30, 1, radarSpeedMode),
    sliderRow('arcExtra.radarSize', 'arcExtra', 'mdtx.settings.arcExtra.radarSize', radarSizePref,
      0, 50, 1, radarSizeMode),
  ];
}

/** The category header (SettingsV2.CategoryUI.buildUI, SettingsV2.kt L335-343):
 * accent title + a 3px accent underline — skipped for the '' category
 * (dot-less names like minimapSize, kt L336 `key.isNotEmpty()`). */
function categoryHeader(t: Table, title: string): void {
  t.add(title).color(Pal.accent).padTop(10).padBottom(5).center().row();
  t.image(Styles.accentDrawable, Pal.accent).growX().height(3).padBottom(10).row();
}

/**
 * SettingsV2.buildSettingsTable (SettingsV2.kt L348-386): a search row
 * (Icon.zoom + field + the Icon.filter onlyModified toggle) above the
 * categorized setting rows, rebuilt on every search/filter change. Builds
 * into `target` when given (the settings-menu category passes its own table,
 * Settings.java L15-18), else into a fresh Table (the quickTool gear dialog).
 */
export function buildSettingsTable(target?: Table): Table {
  const root = target ?? new Table();
  root.clearChildren();
  const searchTable = root.table().growX().get();
  root.row();
  const contentTable = root.table().growX().get();
  root.row();

  let settingSearch = '';
  let onlyModified = false;
  const rebuildContent = (): void => {
    contentTable.clearChildren();
    const categories = new Map<string, SettingRow[]>();
    const q = settingSearch.toLowerCase();
    for (const row of settingRows()) {
      // SettingsV2.kt L362-364 — the four match fields: category.key /
      // category.title / setting.name / setting.title (contains, ignoreCase).
      // The '' category (dot-less names) has no localized title.
      const categoryTitle = row.category.length > 0 ? mdt(`mdtx.settings.cat.${row.category}`) : '';
      const match = (!onlyModified || row.modified()) && (
        q.length === 0
        || row.name.toLowerCase().includes(q)
        || row.title.toLowerCase().includes(q)
        || row.category.toLowerCase().includes(q)
        || categoryTitle.toLowerCase().includes(q)
      );
      if (!match) continue;
      const list = categories.get(row.category) ?? [];
      list.push(row);
      categories.set(row.category, list);
    }
    for (const [key, rows] of [...categories.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      contentTable.table((cat) => {
        if (key.length > 0) categoryHeader(cat, mdt(`mdtx.settings.cat.${key}`));
        for (const row of rows) {
          cat.table((r) => row.build(r)).growX().padBottom(4).row();
        }
      }).growX().padBottom(8).row();
    }
  };

  searchTable.image(Icon.zoom);
  searchTable.field('', (text) => {
    settingSearch = text;
    rebuildContent();
  }).growX();
  searchTable.button(Icon.filter, Styles.squareTogglei, iconMed, () => {
    onlyModified = !onlyModified;
    rebuildContent();
  }).checked(() => onlyModified).tooltip(mdt('mdtx.settings.onlyModified'));

  rebuildContent();
  return root;
}

/** NewToolTable.kt L82-99 — the gear's "@settings" dialog (non-modal). */
export function showMindustryXSettings(): void {
  const scene = Core.scene;
  if (scene == null) return;

  const dialog = new Dialog(UI.get('settings'));
  const content = buildSettingsTable();
  dialog.cont.pane(content).grow().row();
  dialog.cont.button(UI.get('close'), Icon.left, () => dialog.hide()).fillX().row();
  dialog.closeOnBack();
  dialog.isModal = false;
  dialog.margin(16);
  dialog.show();
  // width = parent.width.coerceAtMost(600), height ≤ 800 (kt L97-98)
  dialog.update(() => {
    dialog.setWidth(Math.min(scene.getWidth(), 600));
    dialog.setHeight(Math.min(scene.getHeight(), 800));
  });
}

// ---------------------------------------------------------------------------
// the settings-menu categories (Settings.java L12-27 + patch 0022)
// ---------------------------------------------------------------------------

/**
 * The vanilla settings-menu "MindustryX" category table (Settings.java
 * L15-19): `SettingsV2.buildSettingsTable(this); add().width(500).row()` —
 * the V2 content built into the category's own table plus the 500-wide
 * spacer row that keeps the settings pane width stable. Rebuilt per call
 * (upstream visible(index) → tables.get(index).build()).
 */
export function buildMindustryXSettingsTable(): Table {
  const table = new Table();
  table.left(); // SettingsTable() ctor — the vanilla category tables are left()
  buildSettingsTable(table);
  table.add().width(500).row();
  return table;
}

/**
 * The settings-menu category button labels (Settings.java L13
 * "@settings.category.settingV2" = [gold]MindustryX + ArcOld.addSettings'
 * "@settings.arc" = 学术功能; bundle-mdtx.properties L63/L279) — consumed by
 * dialogs.ts settingsDialog (patch 0022's categories loop).
 */
export function mindustryXCategoryTitles(): [string, string] {
  return [mdt('mdtx.settings.category.settingV2'), mdt('mdtx.settings.category.arc')];
}

/** The ArcOld subcategory divider (patch 0022 SettingsMenuDialog.Divider):
 * accent title + a 3px accent fillX line. */
function arcDivider(t: Table, titleKey: string): void {
  t.add(mdt(titleKey)).color(Pal.accent).pad(10).padTop(15).padBottom(4).row();
  t.image(Styles.accentDrawable, Pal.accent).fillX().height(3).padTop(0).padBottom(10).row();
}

/**
 * The "学术功能" settings-menu category content (ArcOld.addSettings,
 * ArcOld.java L90-118 — the ported subset): vanilla SettingsTable rows
 * (blockBars / blockBars_mend under 建筑显示, unitHealthBar under 更多单位属性),
 * driven through the shared settings keys so the V2-style toggles and these
 * rows stay in sync. The remaining 26 ArcOld items' behavior modules are not
 * ported (A5 §3) — omitted this round, recorded in the B3 report.
 */
export function buildArcOldSettingsTable(): Table {
  const root = new Table();
  root.left();

  // ArcOld.java L100-103 — c.addCategory("arcCDisplayBlock") + blockBars(×2)
  arcDivider(root, 'mdtx.arc.category.arcCDisplayBlock');
  const displayBlock = new SettingsTable();
  displayBlock.checkPref('mdtx.drawBars', false, undefined, 'mdtx.settings.blockBars');
  displayBlock.checkPref('mdtx.drawBarsMend', false, undefined, 'mdtx.settings.blockBarsMend');
  root.add(displayBlock).growX().row();

  // ArcOld.java L117-119 — c.addCategory("arcAddUnitInfo") + unitHealthBar
  arcDivider(root, 'mdtx.arc.category.arcAddUnitInfo');
  const unitInfo = new SettingsTable();
  unitInfo.checkPref('mdtx.unitHealthBar', false, undefined, 'mdtx.settings.unitHealthBar');
  root.add(unitInfo).growX().row();

  return root;
}

// ---------------------------------------------------------------------------
// NewToolTable (NewToolTable.kt L31-104)
// ---------------------------------------------------------------------------

/** NewToolTable toggle — flatToggleMenut + checked provider (kt L110-113). */
function toggleButton(
  grid: Table, icon: string, tooltip: string,
  checked: () => boolean, action: () => void,
): void {
  grid.button(icon, Styles.flatToggleMenut, action)
    .checked(() => checked())
    .tooltip(tooltip);
}

/** NewToolTable plain button — cleart style (kt L106-108). */
function plainButton(grid: Table, icon: string, tooltip: string, action: () => void): void {
  grid.button(icon, Styles.cleart, action).tooltip(tooltip);
}

/** The quickTool window content (NewToolTable.init L34-103, ported subset). */
export function buildNewToolTable(): Table {
  const root = new Table(Styles.black6);
  const grid = new GridTable();
  root.add(grid).growX().row();
  grid.defaults().size(iconLarge);

  // L51-56 — the ported render toggles, in upstream order
  toggleButton(grid, '块', mdt('mdtx.tool.blockRender'),
    () => blockRenderLevelPref.get() > 0,
    () => {
      // RenderExt.blockRenderLevel0.cycle(): (get()+1) % 3
      blockRenderLevelPref.set((blockRenderLevelPref.get() + 1) % 3);
      UI.announce(mdt(`mdtx.blockLevel.${blockRenderLevelPref.get()}`), 2);
    });
  toggleButton(grid, '兵', mdt('mdtx.tool.unitShow'),
    () => !unitHidePref.get(), () => unitHidePref.toggle());
  toggleButton(grid, '弹', mdt('mdtx.tool.bulletShow'),
    () => !noBulletShowPref.get(), () => noBulletShowPref.toggle());
  toggleButton(grid, '效', mdt('mdtx.tool.effectsShow'),
    () => renderer.enableEffects,
    () => {
      // Settings.toggle("effects") + Java Renderer.update applying it (the
      // port pushes the value instead of polling — dialogs.ts applyGraphics
      // is the vanilla equivalent)
      const next = !appSettings().getBool('effects', true);
      appSettings().putBool('effects', next);
      renderer.enableEffects = next;
    });
  toggleButton(grid, '墙', mdt('mdtx.tool.darknessShow'),
    () => blockrenderer.enableDarkness,
    () => blockrenderer.setEnableDarkness(!blockrenderer.enableDarkness));
  // L58 — the radar button: plain (not checked), toggles ArcRadar.mobileRadar
  plainButton(grid, getUnicodeStr('radar') || radarGlyph, mdt('mdtx.tool.radar'),
    () => radarPref.toggle());

  // L75-101 — the custom-buttons GridTable row; only the settings gear is
  // ported (custom chat/script macros are multiplayer-only)
  const custom = new GridTable();
  custom.defaults().size(iconLarge);
  plainButton(custom, settingsGlyph, mdt('mdtx.tool.customButtons'), () => showMindustryXSettings());
  root.add(custom).fillX().row();

  return root;
}

// ---------------------------------------------------------------------------
// AdvanceToolTable — the mappingTool window (AdvanceToolTable.kt L34-133)
// ---------------------------------------------------------------------------

/**
 * Java PlayerComp.team(next) (L266-271): team = next; if(unit != null)
 * unit.team(next). The port's Player/Unit expose plain `team` fields.
 */
function changePlayerTeam(team: Team): void {
  if (Vars.player.team === team) return;
  Vars.player.team = team;
  const unit = Vars.player.unit as Unit | null;
  if (unit != null) unit.team = team;
}

/**
 * The mappingTool window content: the upstream warning line; the 单位
 * section (kt L47-73 — fill/clear core, suicide + the 单位工厂-X entry);
 * the 队伍 section (kt L75-87 — the 6 base-team toggles + the "+"
 * TeamSelectDialog button); the 沙漏 row (kt L131-132). The 建筑/规则
 * cheat sections stay unported (W20 decision — LogicExt/VarsX/
 * CustomRulesDialog dependencies).
 */
export function buildAdvanceToolTable(): Table {
  const root = new Table(Styles.black6);
  // kt L45 — the yellow warning line
  root.add(mdt('mdtx.mapping.warning')).color(Color.yellow).colspan(2).row();

  // kt L47-73 — the 单位 section (the Payload-IO 克隆 button is not
  // portable: this port has no unit payloads — documented deviation)
  root.add(mdt('mdtx.advance.unit'));
  const unitTable = root.table().growX().get();
  unitTable.defaults().size(iconMed).pad(4);
  // kt L50-53 — Items.copper.emoji() + "+": fill every core item
  unitTable.button(getUnicodeStr('copper') + '+', Styles.cleart, () => {
    const core = Vars.player.team.core() as { items: ItemModule | null; storageCapacity: number } | null;
    if (core == null || core.items == null) return;
    for (const item of content.byType(ContentType.item) as Item[]) {
      core.items.set(item, core.storageCapacity);
    }
  }).tooltip(mdt('mdtx.advance.fillCore'));
  // kt L54-57 — copper "[red]-": clear the core
  unitTable.button(getUnicodeStr('copper') + '[red]-', Styles.cleart, () => {
    const core = Vars.player.team.core() as { items: ItemModule | null } | null;
    if (core == null || core.items == null) return;
    core.items.clear();
  }).tooltip(mdt('mdtx.advance.clearCore'));
  // kt L71 — gamma "[red]×": suicide (player.unit().kill())
  unitTable.button(getUnicodeStr('gamma') + '[red]\u00D7', Styles.cleart, () => {
    const unit = Vars.player.unit as Unit | null;
    if (unit != null && !unit.dead) unit.kill();
  }).tooltip(mdt('mdtx.advance.suicide'));
  // kt L72 — Icon.waves: the 单位工厂-X (UnitFactoryDialog)
  unitTable.button(Icon.waves, Styles.clearNonei, () => showUnitFactoryDialog())
    .tooltip(mdt('mdtx.advance.unitFactoryX'));
  root.row();

  // kt L75-87 — the 队伍 section: 6 base-team toggles + the "+" picker
  root.add(mdt('mdtx.advance.team'));
  const teamTable = root.table().growX().get();
  teamTable.defaults().size(iconMed).maxWidth(120).pad(4).padRight(8);
  for (const team of Team.baseTeams) {
    if (team == null) continue;
    // kt L79-82: button(team.localized(), flatToggleMenut) { player.team(team) }
    //   .checked { player.team() === team }; label setWrap(false) + team color
    const btn = teamTable.button(team.localized(), Styles.flatToggleMenut, () => changePlayerTeam(team))
      .checked(() => Vars.player.team === team).get();
    btn.getLabel().setWrap(false);
    btn.getLabel().setColor(team.color);
  }
  // kt L84-86 — "+": TeamSelectDialog.pickOne(player::team, player.team()),
  //   checked while the current team is NOT one of the 6 base teams
  teamTable.button('+', Styles.flatToggleMenut, () => pickOneTeam(changePlayerTeam, Vars.player.team))
    .checked(() => !Team.baseTeams.some((t) => t === Vars.player.team))
    .tooltip(mdt('mdtx.advance.moreTeams'));
  root.row();

  // kt L131-132 — 沙漏： + table(TimeControl::draw)
  root.add(mdt('mdtx.mapping.hourglass'));
  root.table((t) => drawTimeControl(t));
  return root;
}
