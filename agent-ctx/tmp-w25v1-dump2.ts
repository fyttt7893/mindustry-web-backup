// ore scan via overlay block name field
import { booted } from '/tmp/w25/b1/boot';
async function main() {
  await booted;
  const { state, GameRules } = await import('/home/z/my-project/src/game/mindustry/core/state.ts');
  const { world } = await import('/home/z/my-project/src/game/mindustry/world/world.ts');
  const { MapIO } = await import('/home/z/my-project/src/game/mindustry/io/mapio.ts');
  const { GameMap } = await import('/home/z/my-project/src/game/mindustry/maps/maps.ts');
  const Core = (await import('/home/z/my-project/src/game/core.ts')).default;
  const mapsRoot = Core.files.internal('maps');
  const info = await MapIO.createMap(mapsRoot.child('serpulo/groundZero.msav'), false);
  const map = GameMap.fromInfo(info);
  const rules = map.rulesBase(new GameRules());
  state.reset(); state.rules = rules;
  await MapIO.loadMap(map.fi, world.context);
  const core = state.rules.defaultTeam.data().cores[0];
  const cx = core.tile.x, cy = core.tile.y;
  console.log('core:', cx, cy, 'player unit:', (state.rules as any).defaultLoadout || 'n/a');
  const counts: Record<string, number> = {};
  const copperNear: string[] = []; const leadNear: string[] = [];
  for (let x = cx - 45; x < cx + 45; x++) for (let y = cy - 45; y < cy + 45; y++) {
    const t = world.tile(x, y); if (!t) continue;
    const ov = t.overlay as any;
    const nm = ov && ov.name ? String(ov.name) : '';
    if (nm.startsWith('ore-')) {
      counts[nm] = (counts[nm] ?? 0) + 1;
      if (nm === 'ore-copper' && Math.abs(x - cx) < 26 && copperNear.length < 30) copperNear.push(`${x},${y}`);
      if (nm === 'ore-lead' && leadNear.length < 15) leadNear.push(`${x},${y}`);
    }
  }
  console.log('ore counts 90x90:', JSON.stringify(counts));
  console.log('copper near core:', copperNear.join(' '));
  console.log('lead near core:', leadNear.join(' '));
  // core's surrounding occupancy (buildable area)
  const around: string[] = [];
  for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) {
    const t = world.tile(cx + dx, cy + dy); if (!t) continue;
    const s = t.solid() ? 'S' : '.';
    if (t.build) around.push(`(${cx+dx},${cy+dy}):${(t.build as any).block?.name ?? '?'}:${s}`);
  }
  console.log('buildings near core:', around.join(' '));
  // spawn points (spawn zones)
  const spawns = (rules.spawns || []) as any[];
  console.log('spawn groups:', spawns.length ? spawns.map(g => `${g.type?.name ?? g.type}@${g.spawn}`).join(' ') : 'none');
}
main().catch((e) => { console.error('FAIL', (e && e.stack) || e); process.exit(1); });
