/**
 * index.ts — MindustryX client-QoL mod layer (W20-A3 / W21-A7).
 *
 * Source project: TinyLake/MindustryX ("Optimized mindustry server & client
 * with more API & QoL (v154+, compatible with vanilla)") — the client QoL
 * subset ported to this JS Mindustry port. The Java client wires every
 * feature from `src/mindustryX/Hooks.java` (init → feature init calls, L39-48)
 * and the UI from `src/mindustryX/features/UIExtKt.kt` (init → OverlayUI.init
 * + window registration, L20-70); activate() below is that single wiring
 * point.
 *
 * Activation contract (from boot/launcher.ts):
 *   - ONLY runs when the page is loaded with `?mdtx=true`
 *     (mindustry/core/vars.ts `mdtxEnabled` — the same URL-parameter pattern
 *     as `?device=mobile|desktop`). The module is a DYNAMIC import, so
 *     without the flag none of this code is ever fetched, imported or run —
 *     zero behavior difference, zero import side effects (ground rule
 *     §1.4: no module-scope registration depending on other modules' values
 *     at eval time; everything below runs post-boot inside activate()).
 *   - Called after the app loop has started (post ClientLoadEvent wiring),
 *     so Core.scene/Core.fonts/renderer/Groups are all live.
 *
 * Ported features (see each module header for the Java source + lines):
 *   timecontrol.ts  TimeControl.java      — game speed ×½/×2/pause/normal
 *   damagepopup.ts  DamagePopup.java      — damage/heal number popups
 *   waveinfo.ts     WaveInfoDisplay.java + ArcWaveSpawner.java — wave preview
 *   spawnshow.ts    ArcSpawnerShow.java   — spawn-point drop-zone inspector
 *   mouseinfo.ts    RenderExt.java L333-  — cursor coordinate label
 *   renderext.ts    RenderExt.java + ArcUnits.java — unitHide/noBulletShow/
 *                    blockRenderLevel/drawBars/unitHealthBar render filters
 *   radar.ts        ArcRadar.java         — the arc world radar
 *   minimapext.ts   patch 0031            — minimap spawns + camera bounds
 *   coreitems.ts    NewCoreItemsDisplay.java — core items/units/power/plans
 *   shiftreplace.ts patch 0062            — shift-drag conveyor replacement
 *   overlayui.ts    OverlayUI.kt          — the window manager (entry UI)
 *   tooltable.ts    NewToolTable.kt + SettingsV2.kt + AdvanceToolTable.kt
 *   teamselect.ts   TeamSelectDialog.java — the 256-team picker (队伍选择器)
 *   unitfactory.ts  UnitFactoryDialog.java + ContentSelectDialog.java — the
 *                   单位工厂 cheat/unit-spawner dialog
 *   auxiliary.ts    AuxiliaryTools.java + AutoFill.kt + ArcOld.updatePlayer
 *                   (W25-B3: registered below — was an orphan module)
 *   controlgroups.ts ControlGroupTable.java (W25-B3: registered below)
 *   teamsstats.ts   TeamsStatDisplay.kt (W25-B3: registered below)
 *
 * The UI entry is the MindustryX OverlayUI (UIExtKt.init): a left-edge gear
 * button (or the Z key) opens the window manager; the feature panels are
 * draggable windows added from the panel picker. Feature toggles live in
 * the quickTool window's settings dialog (the gear button inside it) AND in
 * the vanilla settings menu's "MindustryX" category (W25-B3, patch 0022 —
 * dialogs.ts settingsDialog).
 */
import { state } from '@/game/mindustry/core/state';
import { mdt } from './mdtx-bundle';
import { initTimeControl } from './timecontrol';
import { initDamagePopup } from './damagepopup';
import { initWaveInfo } from './waveinfo';
import { initSpawnShow } from './spawnshow';
import { initMouseInfo } from './mouseinfo';
import { initRenderExt } from './renderext';
import { initRadar } from './radar';
import { initMinimapExt } from './minimapext';
import { initCoreItems } from './coreitems';
import { initShiftReplace } from './shiftreplace';
import { initOverlayUI, registerWindow } from './overlayui';
import { buildNewToolTable, buildAdvanceToolTable } from './tooltable';
import { buildWaveInfoPanel } from './waveinfo';
import { buildCoreItemsPanel, coreItemsWindowSettings } from './coreitems';
import { initUnitFactory } from './unitfactory';
import { initConstructSelect } from './constructselect';
// W25-B3 (G2) — the W23-F orphan modules, wired into the OverlayUI registry
import { buildAuxiliaryToolsPanel } from './auxiliary';
import { buildControlGroupTable } from './controlgroups';
import { buildTeamsStatsPanel } from './teamsstats';
import { UI } from '@/game/mindustry/ui/ui';

let activated = false;

/** Hooks.init + UIExtKt.init — wires every ported feature once. */
export function activate(): void {
  if (activated) return;
  activated = true;

  // Hooks.java L39-48 feature init order (ported subset): logic features
  // first, UI last
  initTimeControl();
  initDamagePopup();
  initWaveInfo();
  initSpawnShow();
  initMouseInfo();
  // batch 2: render filters (Hooks.java RenderExt.init) before the overlays
  // that draw on top (ArcRadar), then the data panels
  initRenderExt();
  initRadar();
  initMinimapExt();
  initShiftReplace();
  initCoreItems();
  // W25-A7: the UnitFactoryDialog draw hook (setup() L91-112 — the spawn
  // marker + cursor-tile label while picking a position); the dialog itself
  // is reachable from the mappingTool's 单位 section (tooltable.ts)
  initUnitFactory();
  // W25-A7: ConstructSelect.java — the hovered construct-site progress +
  // requirements overlay (RenderExt.onDrawSelect L222-226 wiring)
  initConstructSelect();

  // UIExtKt.init L23-65: OverlayUI.init() first, then window registration.
  // `val inGameOnly = Prov { Vars.state.isGame }`
  initOverlayUI();
  const inGameOnly = (): boolean => state.isGame;
  // registration order = the panel-picker order (upstream L29-65 subset —
  // debug/advanceBuildTool/markAndShare/replay/broadOverlay are not ported;
  // auxiliaryTools/teamsStats/controlGroup wired W25-B3, upstream slots):
  // auxiliaryTools L30 → quickTool L31 → mappingTool L34 → teamsStats L38
  // → coreItems L41 → waveInfo L47 → controlGroup L51.
  registerWindow('auxiliaryTools', buildAuxiliaryToolsPanel(), { availability: inGameOnly });
  registerWindow('quickTool', buildNewToolTable(), { availability: inGameOnly });
  registerWindow('mappingTool', buildAdvanceToolTable(), { availability: inGameOnly });
  registerWindow('teamsStats', buildTeamsStatsPanel(), { availability: inGameOnly });
  registerWindow('coreItems', buildCoreItemsPanel(), {
    availability: inGameOnly,
    settings: coreItemsWindowSettings(),
  });
  registerWindow('waveInfo', buildWaveInfoPanel(), { availability: inGameOnly });
  registerWindow('controlGroup', buildControlGroupTable(), { availability: inGameOnly });

  // W25-B3 (G6) — expose the activation (the entry is the OverlayUI gear/Z
  // key and, since W25-B3, the vanilla settings menu's MindustryX category);
  // upstream has no announcement — this is a port-side addition using the
  // upstream mdtx.activated string.
  UI.announce(mdt('mdtx.activated'));
}
