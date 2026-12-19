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
  console.log('cols x103..x113, rows y36..y56 (L=lead C=copper B=building .=floor)');
  for (let y = 36; y <= 56; y++) {
    let row = '';
    for (let x = 103; x <= 113; x++) {
      const t = world.tile(x, y); if (!t) { row += '?'; continue; }
      const ov = t.overlay as any; const nm = ov && ov.name ? String(ov.name) : '';
      row += nm === 'ore-copper' ? 'C' : nm === 'ore-lead' ? 'L' : (t.build ? 'B' : '.');
    }
    console.log(String(y).padStart(3), row);
  }
}
main().catch((e) => { console.error('FAIL', (e && e.stack) || e); process.exit(1); });
