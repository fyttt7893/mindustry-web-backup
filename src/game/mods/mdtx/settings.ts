/**
 * settings.ts — per-feature toggles for the MindustryX port.
 *
 * Java source: TinyLake/MindustryX `src/mindustryX/features/SettingsV2.kt`
 * (CheckPref — a named boolean setting persisted through Core.settings with
 * an in-memory default; e.g. DamagePopup.java L41-44
 * `new CheckPref("damagePopup.enable")`). The port keeps the same
 * key-namespace (`mdtx.` prefix instead of the scattered upstream names) on
 * the shared localStorage-backed settings instance, so toggles survive page
 * reloads exactly like the desktop mod.
 *
 * All ported feature toggles default ON where the feature was previously
 * always-on in this port (the whole mod layer is opt-in via ?mdtx=true; the
 * upstream per-feature defaults vary and are documented per module — this is
 * the port-wide policy from W20-A3).
 *
 * UI rework (W21-A7): the feature toggles live in the SettingsV2-style
 * dialog (tooltable.ts showMindustryXSettings) with the upstream bundle
 * texts; waveInfo / coreItems are OverlayUI WINDOWS now (overlayui.ts) and
 * no longer have standalone prefs.
 */
import { appSettings } from '@/game/mindustry/core/vars';

/** SettingsV2.CheckPref subset: named persisted boolean. */
export class CheckPref {
  constructor(public readonly key: string, private readonly def: boolean) {}

  get(): boolean {
    try {
      return appSettings().getBool(this.key, this.def);
    } catch {
      return this.def;
    }
  }

  set(value: boolean): void {
    appSettings().putBool(this.key, value);
  }

  /** The upstream default (for the "modified" filter + reset buttons). */
  getDefault(): boolean { return this.def; }

  /** CheckPref.toggle(). */
  toggle(): void {
    this.set(!this.get());
  }
}

/** SettingsV2.MemoryStore subset (SettingsV2.kt L29-45): a named boolean
 * whose value lives ONLY for the page session — never written to
 * Core.settings, reset to the default on reload (upstream uses it for
 * entityRender.unitHide: RenderExt.java L63
 * `new CheckPref("entityRender.unitHide", new MemoryStore<>(false))`). */
export class MemoryCheckPref extends CheckPref {
  private memory: boolean;

  constructor(key: string, def: boolean) {
    super(key, def);
    this.memory = def;
  }

  get(): boolean { return this.memory; }

  set(value: boolean): void { this.memory = value; }
}

/** SettingsV2.SliderPref subset: named persisted int (UI slider not ported —
 * upstream SettingsV2.kt exposes these through a settings screen with
 * min/max/step; the port keeps the persisted int with the upstream default). */
export class IntPref {
  constructor(public readonly key: string, private readonly def: number) {}

  get(): number {
    try {
      return appSettings().getInt(this.key, this.def);
    } catch {
      return this.def;
    }
  }

  set(value: number): void {
    appSettings().putInt(this.key, value);
  }

  getDefault(): number { return this.def; }
}

// -- feature toggles (upstream keys in comments) -------------------------------

/** DamagePopup.java L42 `damagePopup.enable` (upstream default: off). */
export const damagePopupPref = new CheckPref('mdtx.damagePopup', true);
/** DamagePopup.java L43 `damagePopup.playerOnly` (default true). */
export const damagePopupPlayerOnlyPref = new CheckPref('mdtx.damagePopup.playerOnly', true);
/** DamagePopup.java L44 `damagePopup.showHeal` (upstream default: off). */
export const healPopupPref = new CheckPref('mdtx.damagePopup.showHeal', true);
/** DamagePopup.java L45 SliderPref `damagePopup.minHealth` 0..4000 step 50 (default 600). */
export const damagePopupMinHealthPref = new IntPref('mdtx.damagePopup.minHealth', 600);

/** RenderExt.java L68 `gameUI.spawnerWaveDisplay` (upstream default: true). */
export const spawnerShowPref = new CheckPref('mdtx.spawnerShow', true);
/** RenderExt.java L70 `gameUI.mouseInfo` (upstream default: off; demo default on). */
export const mouseInfoPref = new CheckPref('mdtx.mouseInfo', true);

// -- RenderExt render filters (RenderExt.java L61-101) -------------------------

/** RenderExt.java L64 `entityRender.unitHide` (MemoryStore default false). */
export const unitHidePref = new CheckPref('mdtx.unitHide', false);
/** RenderExt.java L65 `entityRender.unitHideExcludePlayers` (default true). */
export const unitHideExcludePlayersPref = new CheckPref('mdtx.unitHideExcludePlayers', true);
/** RenderExt.java L66 SliderPref `entityRender.unitHideMinHealth` 0..4000 step 50 (default 0). */
export const unitHideMinHealthPref = new IntPref('mdtx.unitHideMinHealth', 0);
/** RenderExt.java L61 `entityRender.noBulletShow` (default false). */
export const noBulletShowPref = new CheckPref('mdtx.noBulletShow', false);
/** RenderExt.java L80 ChoosePref `block.renderLevel` — 0 hide all / 1 status only / 2 full (default 2). */
export const blockRenderLevelPref = new IntPref('mdtx.blockRenderLevel', 2);
/** RenderExt.java L130 `blockBars` (default false). */
export const drawBarsPref = new CheckPref('mdtx.drawBars', false);
/** RenderExt.java L131 `blockBars_mend` (default false). */
export const drawBarsMendPref = new CheckPref('mdtx.drawBarsMend', false);
/** RenderExt.java L79 SliderPref `block.healthBarMinHealth` 0..4000 step 50 (default 0). */
export const healthBarMinHealthPref = new IntPref('mdtx.healthBarMinHealth', 0);
/** ArcUnits.java L32 `unitHealthBar` (default false). */
export const unitHealthBarPref = new CheckPref('mdtx.unitHealthBar', false);

// -- ArcRadar / minimap ---------------------------------------------------------

/** ArcRadar.mobileRadar activation (upstream: BindingExt.arcDetail keybind,
 * default unset — the port replaces the keybind with the NewToolTable
 * 雷达开关 button, which toggles exactly this pref). */
export const radarPref = new CheckPref('mdtx.radar', false);
/** Minimap extras in the HUD minimap (patches/client/0031 — always on
 * upstream; the port keeps the always-on pref, no toggle UI). */
export const minimapExtPref = new CheckPref('mdtx.minimapExt', true);

// -- NewCoreItemsDisplay section toggles (upstream keys, default true) ---------
// Java: NewCoreItemsDisplay.java L53-56 — the coreItems WINDOW's gear-panel
// checkboxes (settingV2.coreItems.showItem/showUnit/showPlan/showPower).
export const coreItemsShowItemPref = new CheckPref('mdtx.coreItems.showItem', true);
export const coreItemsShowUnitPref = new CheckPref('mdtx.coreItems.showUnit', true);
export const coreItemsShowPlanPref = new CheckPref('mdtx.coreItems.showPlan', true);
export const coreItemsShowPowerPref = new CheckPref('mdtx.coreItems.showPower', true);
