/**
 * constructselect.ts — port of MindustryX ConstructSelect (建造中工地信息).
 *
 * Java sources: TinyLake/MindustryX
 *  - `src/mindustryX/features/draw/ConstructSelect.java` (whole file, L16-83):
 *    draw(ConstructBuild) — while hovering a construct site of the player's
 *    team, draws the progress percentage + the remaining-time estimate ABOVE
 *    the site (L46-64) and the per-item requirement breakdown (invested/
 *    needed/core amount, colored by availability, L67-81) at its bottom-left
 *    corner. The speed estimate samples `progress` every 10 ticks
 *    (samplePeriod L17, Interval L18) into a lerp-smoothed ticks/sec
 *    (L48-55), reset whenever the previous frame did not draw the overlay
 *    (frameId gap L32-36).
 *  - Wiring: `RenderExt.java` L214-227 onDrawSelect — the OverlayRenderer
 *    hover patch (patches/client/0011-HR-RenderExt.patch, OverlayRenderer.java
 *    L217-220 `build.drawSelect()` → `RenderExt.onDrawSelect(build)`) calls
 *    `Draw.z(Layer.flyingUnit + 0.1f); ConstructSelect.draw(constructBuild)`
 *    for every hovered ConstructBuild (the "BlockUnit之上" layer comment).
 *
 * Deviations (documented):
 *  - The port cannot patch OverlayRenderer (inputhandler.ts is another
 *    agent's file): the hook wraps `ConstructBuild.prototype.drawSelect`
 *    instead — the vanilla hover call path (inputhandler drawOverlays →
 *    hovered.drawSelect()) runs the original item-row first, then this
 *    overlay. Same trigger, same frame.
 *  - `Core.graphics.getFrameId()` (render frame counter) does not exist in
 *    the port; `Time.globalTime` advances by ~1 per render frame (raw,
 *    unscaled — time.ts updateGlobal L90-96) and is used as the frame id.
 *  - The Java z juggle (`Draw.z(Layer.flyingUnit + 0.1f)`) is kept for
 *    parity documentation, but the port's batch draws in call order; the
 *    overlay draws inside the hover drawSelect call (the overlayUI pass),
 *    right after the vanilla item row — above the construct site, under
 *    the later build-beam/fog passes.
 *  - `UI.formatTime` / `UI.formatAmount` — the port's UI (ui.ts L568-576),
 *  - `stack.item.emoji()` (UnlockableContent.java L213
 *    Fonts.getUnicodeStr(name)) → icons.ts getUnicodeStr(item.name).
 */
import { Draw } from '@/game/arc/graphics/batch';
import { Color } from '@/game/arc/graphics/color';
import { Align } from '@/game/arc/graphics/font';
import { Time } from '@/game/arc/util/time';
import { Mathf } from '@/game/arc/util/math';
import { Interval } from '@/game/mindustry/world/building';
import { ConstructBuild } from '@/game/mindustry/world/blocks/buildblock';
import { state } from '@/game/mindustry/core/state';
import { Layer } from '@/game/mindustry/graphics/layer';
import { Lod } from '@/game/mindustry/graphics/drawf';
import { Pal } from '@/game/mindustry/entities/effects';
import { UI } from '@/game/mindustry/ui/ui';
import { getUnicodeStr } from '@/game/mindustry/ui/icons';
import { drawWorldText } from './drawtext';
import type { ItemStack } from '@/game/mindustry/type/types';

/** Java L17 samplePeriod = 10 (ticks between progress samples). */
const samplePeriod = 10;

/** Java L18 — the shared sampling Interval. */
const timer = new Interval(1);

/** Java L20 alpha = 0.5 (the speed-lerp factor). */
const alpha = 0.5;

/** Java L21-24 — the smoothed progress-per-tick + the sampling state. */
let smoothSpeed = 0;
let lastFrameId = 0;
let lastProgress = 0;

/** Strings.autoFixed — Java Strings.autoFixed(v, maxDecimals). */
function autoFixed(v: number, maxDecimals: number): string {
  const s = v.toFixed(maxDecimals);
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}

/** Strings.fixed — fixed decimals WITHOUT the auto-trim. */
function fixed(v: number, decimals: number): string {
  return v.toFixed(decimals);
}

/** Java L26-82 draw(ConstructBuild) — the hover overlay. */
function drawConstructSelect(build: ConstructBuild): void {
  // Java L27-30: if(!Lod.l2) return; if(constructBuild.team.core() == null) return;
  if (!Lod.l2) return;
  const core = build.team.core() as { items: { get(item: ItemStack['item']): number } | null } | null;
  if (core == null) return;

  // Java L39-40: scl = block.size / 4f; buildHitSize = hitSize()
  // (Building.block is nullable but always the construct placeholder here)
  const scl = (build.block?.size ?? 1) / 4;
  const buildHitSize = build.hitSize();

  // Java L26-82 draw(ConstructBuild) — the hover overlay.
  // Java L32-37: reset the estimator when the previous frame did not draw
  // (Core.graphics.getFrameId() → the port's per-frame Time.globalTime).
  const frameId = Time.globalTime;
  if (frameId - lastFrameId > 1) {
    smoothSpeed = 0;
    timer.clear();
  }
  lastFrameId = frameId;

  const current = build.current;
  const progress = build.progressv;

  // Java L46: the top text position — (x, y + hitSize/2)
  const posX = build.x;
  const posY = build.y + buildHitSize / 2;

  // Java L48-55: sample the raw progress-per-tick every samplePeriod ticks
  if (!state.isPaused) {
    const passTime = timer.getTime(0);
    if (timer.get(samplePeriod)) {
      const rawSpeed = (progress - lastProgress) / passTime;
      smoothSpeed = Mathf.lerp(smoothSpeed, rawSpeed, alpha);
      lastProgress = progress;
    }
  }
  const speed = smoothSpeed;

  // Java L58-63: the remaining-time suffix
  let timeStr = '';
  if (!Mathf.zero(speed)) {
    const leftTicks = (speed > 0 ? 1 - progress : progress) / Math.abs(speed);
    timeStr = leftTicks < 600
      ? `(${autoFixed(leftTicks / 60, 1)}s)`
      : `(${UI.formatTime(leftTicks)})`;
  }

  // Java L64: progress% + time — Pal.accent, Align.bottom
  Draw.z(Layer.flyingUnit + 0.1);
  drawWorldText(`${fixed(progress * 100, 2)}%${timeStr}`, posX, posY, scl, Pal.accent, Align.bottom);

  // Java L67-79: the per-item requirement breakdown
  if (current == null) return;
  const requirements: ItemStack[] = current.requirements;
  let text = '';
  for (let i = 0; i < requirements.length; i++) {
    const stack = requirements[i];
    const consumeAmount = state.rules.buildCostMultiplier * stack.amount;
    const coreAmount = core.items?.get(stack.item) ?? 0;

    const investItem = Math.trunc(progress * consumeAmount);
    const needItem = Math.trunc(consumeAmount) - investItem;
    const hasItem = coreAmount >= needItem;

    if (i !== 0) text += '\n';
    // Java L78: item.emoji() + [#ffd37f]/[#e55454] + invest/need/coreAmount
    text += getUnicodeStr(stack.item.name)
      + (hasItem ? '[#ffd37f]' : '[#e55454]')
      + investItem + '/' + needItem + '/' + UI.formatAmount(coreAmount) + '[]';
  }

  // Java L80-81: the bottom-left text position — (x - hitSize/2, y - hitSize/2)
  drawWorldText(text, build.x - buildHitSize / 2, build.y - buildHitSize / 2, scl, Color.white, Align.topLeft);
  Draw.z(Layer.overlayUI);
}

// ---------------------------------------------------------------------------
// wiring — the RenderExt.onDrawSelect ConstructBuild branch (L222-226)
// ---------------------------------------------------------------------------

/** Whether the prototype wrapper is installed (single install). */
let installed = false;

/**
 * Installs the hover overlay: wraps `ConstructBuild.prototype.drawSelect`
 * so every hovered construct site of the player's team renders the progress
 * + requirements overlay after the vanilla item row (Java wiring: patch
 * 0011 OverlayRenderer L217-220 → RenderExt.onDrawSelect L222-226).
 * Called from index.ts activate().
 */
export function initConstructSelect(): void {
  if (installed) return;
  installed = true;
  const proto = ConstructBuild.prototype as unknown as {
    drawSelect(this: ConstructBuild): void;
  };
  const orig = proto.drawSelect;
  proto.drawSelect = function wrappedDrawSelect(this: ConstructBuild): void {
    orig.call(this);
    // The team gate lives in the caller (Java OverlayRenderer L219
    // `build.team == player.team()` — the port's inputhandler hover check),
    // same as the vanilla item-row drawSelect above.
    drawConstructSelect(this);
  };
}
