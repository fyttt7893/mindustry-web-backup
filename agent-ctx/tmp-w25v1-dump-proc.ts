// W25-V1: dump GZ world-processor mlog codes + rules loadout, headless (browser acceptance prep).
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
  console.log('== rules after rulesBase ==');
  console.log('loadout:', JSON.stringify(rules.loadout));
  console.log('waves:', rules.waves, 'waveTimer:', rules.waveTimer, 'waveSending:', rules.waveSending,
    'waveSpacing:', rules.waveSpacing, 'winWave:', rules.winWave);
  state.reset();
  state.rules = rules;
  await MapIO.loadMap(map.fi, world.context);
  console.log('== processor codes ==');
  let n = 0;
  for (const b of world.builds()) {
    if (b == null) continue;
    const anyB = b as any;
    if (anyB.block && String(anyB.block.name) === 'world-processor') {
      n++;
      console.log(`--- processor #${n} @ (${b.tile.x},${b.tile.y}) ---`);
      console.log(anyB.code ?? '(no code)');
    }
  }
  console.log('processors total:', n);
  console.log('== core positions ==');
  for (const c of state.rules.defaultTeam.data().cores) console.log('core tile:', c.tile.x, c.tile.y);
  console.log('== ore near core (copper/lead within 40 tiles) ==');
  const core = state.rules.defaultTeam.data().cores[0];
  if (core) {
    const cx = core.tile.x, cy = core.tile.y;
    const counts: Record<string, number> = {};
    const near: string[] = [];
    for (let x = cx - 40; x < cx + 40; x++) for (let y = cy - 40; y < cy + 40; y++) {
      const t = world.tile(x, y);
      if (!t) continue;
      const ov = t.overlay();
      if (ov && String(ov.name).startsWith('ore-')) {
        counts[ov.name] = (counts[ov.name] ?? 0) + 1;
        if (near.length < 8 && String(ov.name) === 'ore-copper') near.push(`${x},${y}`);
      }
    }
    console.log('ore counts:', JSON.stringify(counts));
    console.log('copper tiles near core (first 8):', near.join(' '));
  }
}
main().catch((e) => { console.error('FAIL', (e && e.stack) || e); process.exit(1); });
