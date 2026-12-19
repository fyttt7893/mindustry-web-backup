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
  // print copper ore patch rows y=40..55 for x=118..140
  for (let y = 40; y <= 55; y++) {
    let row = '';
    for (let x = 118; x <= 142; x++) {
      const t = world.tile(x, y); if (!t) { row += '?'; continue; }
      const ov = t.overlay as any; const nm = ov && ov.name ? String(ov.name) : '';
      row += nm === 'ore-copper' ? 'C' : nm === 'ore-lead' ? 'L' : (t.build ? 'B' : '.');
    }
    console.log(String(y).padStart(3), row);
  }
  console.log('cols: x118..142 (C=copper L=lead B=build .=floor)');
}
main().catch((e) => { console.error('FAIL', (e && e.stack) || e); process.exit(1); });
