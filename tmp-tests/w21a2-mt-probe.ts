import { parseAatls } from '@/game/arc/graphics/region';
import { readFileSync } from 'node:fs';
const data = readFileSync('public/assets/sprites/sprites.aatls');
const { regions } = parseAatls(new Uint8Array(data));
const names = new Set(regions.map(r => r.name));
for (const n of ['metal-tiles-11','metal-tiles-12','metal-tiles-13','metal-tiles-21','metal-tiles-22','metal-tiles-101','etal-tiles-1','etal-tiles-21','metal-tiles-1-13','metal-tiles-2-13']) {
  console.log(n, names.has(n) ? 'EXISTS' : 'missing');
}
// count the weird 'etal-' regions
const weird = regions.filter(r => r.name.startsWith('etal-')).map(r => r.name).sort();
console.log('weird etal- regions:', weird.length, weird.slice(0, 12));
