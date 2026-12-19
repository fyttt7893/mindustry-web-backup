/**
 * teamselect.ts — port of MindustryX TeamSelectDialog (队伍选择器).
 *
 * Java sources: TinyLake/MindustryX
 *  - `src/mindustryX/features/ui/TeamSelectDialog.java` (whole file, L13-54):
 *    the BaseDialog with a pane of ALL 256 team buttons — 10 per row, each
 *    row starting at id%10==6 prefixed by the teamRange label
 *    (VarsX.bundle.teamRange — UiTextBundle.kt L103: "队伍：$id~${id+9}"),
 *    every button a whiteui imageUp tinted with the team color
 *    (`.with(b -> b.getStyle().imageUpColor = team.color)`, L30) that fires
 *    the installed `cons` and tracks `lastTeam` (L27-29); `pickOne(cons,
 *    selectedTeam)` L37-40 remembers the selection, `pickOne(cons)` L42-47
 *    selects with `t == lastTeam` checked and hides on click;
 *    `select(checked, cons)` L49-53 installs the two callbacks and shows.
 *  - Wiring: `UIExt.java` L27/L34 (the single `teamSelect` instance) and
 *    `ui/toolTable/AdvanceToolTable.kt` L84-86 — the "+" button of the
 *    mappingTool's 队伍 section: `UIExt.teamSelect.pickOne({ team ->
 *    Vars.player.team(team) }, Vars.player.team())` — ported in
 *    tooltable.ts buildAdvanceToolTable (the 队伍 section rows).
 *
 * Deviations (documented):
 *  - Java `Team.all` iteration is direct; the port's `Team.all` is a
 *    256-length array fully populated by the static initializer (teams.ts),
 *    so the loop skips nothing but keeps a null guard for safety.
 *  - `Tex.whiteui` (the plain white 8x8 atlas region wrapped as a
 *    TextureRegionDrawable) → the port's shared `Styles.whiteui` Drawable.
 *  - `b.getStyle().imageUpColor = team.color` — the port's ImageButton
 *    constructor COPIES the passed style (widgets.ts ImageButton ctor), so
 *    per-button mutation is safe and does not tint `Styles.clearTogglei`
 *    itself (the port-wide rule from the build-bar placeholder bug).
 *  - The Java class is a singleton field of UIExt; the port keeps module
 *    state (dialog/checked/cons/lastTeam) — same lifecycle.
 */
import { BaseDialog } from '@/game/arc/scene/dialog';
import { Styles } from '@/game/mindustry/ui/styles';
import { Team } from '@/game/mindustry/core/teams';
import { mdt } from './mdtx-bundle';

/** Java L14 `Boolf<Team> checked` — the checked predicate of the current select(). */
let checked: (t: Team) => boolean = () => false;
/** Java L15 `Team lastTeam` — remembered across pickOne() calls. */
let lastTeam: Team | null = null;
/** Java L16 `Cons<Team> cons` — the click consumer installed by select(). */
let cons: ((t: Team) => void) | null = null;

/** The dialog singleton (Java is a single UIExt.teamSelect instance, L27/L34). */
let dialog: BaseDialog | null = null;

/** Java ctor L18-35 — the 256-team pane. */
function buildDialog(): BaseDialog {
  const d = new BaseDialog(mdt('mdtx.teamSelect'));
  d.cont.pane((td) => {
    for (const team of Team.all) {
      if (team == null) continue; // (full 256 array; guard kept for safety)
      if (team.id % 10 === 6) {
        // Java L23-25: td.row(); td.add(VarsX.bundle.teamRange(team.id));
        td.row();
        td.add(mdt('mdtx.teamRange', team.id, team.id + 9));
      }
      // Java L26-30: button(Tex.whiteui, Styles.clearTogglei, 36f, ...) —
      // lastTeam = team; cons.get(team) — then imageUpColor = team.color.
      const btn = td.button(Styles.whiteui, Styles.clearTogglei, 36, () => {
        lastTeam = team;
        cons?.(team);
      })
        .checked(() => checked(team)).pad(3).size(50).get();
      const st = btn.getStyle();
      if (st != null) st.imageUpColor = team.color.cpy();
    }
  });
  // Java L33-34: closeOnBack(); addCloseButton();
  d.closeOnBack();
  d.addCloseButton();
  return d;
}

/** The lazily-built singleton (upstream: one instance for the whole client). */
function getDialog(): BaseDialog {
  if (dialog === null) dialog = buildDialog();
  return dialog;
}

/** Java L49-53 select(checked, cons) — installs the callbacks and shows. */
export function selectTeams(pred: (t: Team) => boolean, consumer: (t: Team) => void): void {
  checked = pred;
  cons = consumer;
  getDialog().show();
}

/** Java L42-47 pickOne(cons) — checked == lastTeam; hide + cons on click. */
function pickOne(consumer: (t: Team) => void): void {
  selectTeams((t) => t === lastTeam, (t) => {
    getDialog().hide();
    consumer(t);
  });
}

/** Java L37-40 pickOne(cons, selectedTeam) — preselect then pickOne. */
export function pickOneTeam(consumer: (t: Team) => void, selectedTeam?: Team | null): void {
  if (selectedTeam != null) lastTeam = selectedTeam;
  pickOne(consumer);
}
