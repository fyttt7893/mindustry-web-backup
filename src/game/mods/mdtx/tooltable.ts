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
import { UI } from '@/game/mindustry/ui/ui';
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
  unitHealthBarPref, radarPref, type CheckPref, type IntPref,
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

/** One SettingsV2 row: category + title + buildUI + modified (SettingsV2.Data). */
interface SettingRow {
  /** SettingsV2 Data.category — the name up to the first dot (kt L161). */
  category: string;
  /** Data.title — bundle settingV2.<name>.name (kt L162). */
  title: string;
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

/** SettingsV2.CheckPref.UI (SettingsV2.kt L231-246): a CheckBox row. */
function checkRow(category: string, title: string, pref: CheckPref): SettingRow {
  return {
    category,
    title,
    modified: () => pref.get() !== pref.getDefault(),
    build(t: Table): void {
      const box = new CheckBox(title);
      box.changed(() => pref.set(box.isChecked));
      box.update(() => box.setChecked(pref.get()));
      t.add(box);
      t.add().expandX();
      resetButton(t, () => pref.set(pref.getDefault()), () => pref.get() === pref.getDefault());
    },
  };
}

/** The ported SettingsV2.ALL subset (upstream key per row in the comments). */
function settingRows(): SettingRow[] {
  return [
    // damagePopup.* (DamagePopup.java L41-44)
    checkRow('damagePopup', mdt('mdtx.settings.damagePopup.enable'), damagePopupPref),
    checkRow('damagePopup', mdt('mdtx.settings.damagePopup.showHeal'), healPopupPref),
    // entityRender.* (RenderExt.java L61-66)
    checkRow('entityRender', mdt('mdtx.settings.entityRender.unitHide'), unitHidePref),
    checkRow('entityRender', mdt('mdtx.settings.entityRender.unitHideExcludePlayers'), unitHideExcludePlayersPref),
    checkRow('entityRender', mdt('mdtx.settings.entityRender.noBulletShow'), noBulletShowPref),
    // gameUI.* (RenderExt.java L68-70 + OverlayUI.kt L451)
    checkRow('gameUI', mdt('mdtx.settings.gameUI.spawnerWaveDisplay'), spawnerShowPref),
    checkRow('gameUI', mdt('mdtx.settings.gameUI.mouseInfo'), mouseInfoPref),
    // gameUI.overlayButton (OverlayUI.kt L451 CheckPref("gameUI.overlayButton",
    // true) — registered into SettingsV2.ALL, so it shows in this dialog)
    checkRow('gameUI', mdt('mdtx.settings.gameUI.overlayButton'), overlayButtonPref),
    // block.renderLevel — ChoosePref (RenderExt.java L80 + SettingsV2.kt L285-289)
    {
      category: 'block',
      title: mdt('mdtx.settings.block.renderLevel'),
      modified: () => blockRenderLevelPref.get() !== blockRenderLevelPref.getDefault(),
      build(t: Table): void {
        // ChoosePref = SliderPref over the value names (SettingsV2.kt L262-281):
        // Stack(slider, title+value label), minWidth 220, growX
        const slider = new Slider(0, 2, 1, false);
        slider.setValue(blockRenderLevelPref.get(), false);
        slider.moved((v) => blockRenderLevelPref.set(Math.trunc(v)));
        slider.update(() => slider.setValue(blockRenderLevelPref.get(), false));

        const content = new Table();
        content.touchable = 'disabled';
        content.add(mdt('mdtx.settings.block.renderLevel')).left().growX();
        content.label(() => mdt(`mdtx.blockLevel.${blockRenderLevelPref.get()}`))
          .padLeft(10).right();

        t.stack(slider, content).minWidth(220).growX();
        resetButton(t, () => blockRenderLevelPref.set(2),
          () => blockRenderLevelPref.get() === 2);
      },
    },
    // old ARC settings MindustryX surfaces (bundle setting.*.name)
    checkRow('arc', mdt('mdtx.settings.blockBars'), drawBarsPref),
    checkRow('arc', mdt('mdtx.settings.blockBarsMend'), drawBarsMendPref),
    checkRow('arc', mdt('mdtx.settings.unitHealthBar'), unitHealthBarPref),
  ];
}

/** The category header (SettingsV2.CategoryUI.buildUI, SettingsV2.kt L335-343). */
function categoryHeader(t: Table, title: string): void {
  t.add(title).color(Pal.accent).padTop(10).padBottom(5).center().row();
  t.image(Styles.accentDrawable, Pal.accent).growX().height(3).padBottom(10).row();
}

/**
 * SettingsV2.buildSettingsTable (SettingsV2.kt L348-386): a search row
 * (Icon.zoom + field + the Icon.filter onlyModified toggle) above the
 * categorized setting rows, rebuilt on every search/filter change.
 */
function buildSettingsTable(): Table {
  const root = new Table();
  const searchTable = root.table().growX().get();
  root.row();
  const contentTable = root.table().growX().get();
  root.row();

  let settingSearch = '';
  let onlyModified = false;
  const rebuildContent = (): void => {
    contentTable.clearChildren();
    const categories = new Map<string, SettingRow[]>();
    for (const row of settingRows()) {
      if (onlyModified && !row.modified()) continue;
      if (settingSearch.length > 0) {
        // SettingsV2.kt L362-364 — match against the category + setting name
        const q = settingSearch.toLowerCase();
        const rowText = `${row.category} ${row.title}`.toLowerCase();
        if (!rowText.includes(q)) continue;
      }
      const list = categories.get(row.category) ?? [];
      list.push(row);
      categories.set(row.category, list);
    }
    for (const [key, rows] of [...categories.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      contentTable.table((cat) => {
        categoryHeader(cat, mdt(`mdtx.settings.cat.${key}`));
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
