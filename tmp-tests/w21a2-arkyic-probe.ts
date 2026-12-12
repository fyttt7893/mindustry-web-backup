import { parseAatls } from '@/game/arc/graphics/region';
import { readFileSync } from 'node:fs';
const data = readFileSync('public/assets/sprites/sprites.aatls');
const { regions } = parseAatls(new Uint8Array(data));
const names = new Set(regions.map(r => r.name));
for (const n of ['arkyic-stone','arkyic-stone1','arkyic-stone2','arkyic-stone3','arkyic-stone-edge','arkyic-stone-boulder']) {
  console.log(n.padEnd(22), names.has(n) ? 'EXISTS' : 'missing');
}
const hits = regions.filter(r => r.name.startsWith('arkyic')).map(r => r.name).sort();
console.log('arkyic* regions:', hits.join(', '));
