import { parseAatls } from '@/game/arc/graphics/region';
import { readFileSync } from 'node:fs';
const data = readFileSync('public/assets/sprites/sprites.aatls');
const { regions } = parseAatls(new Uint8Array(data));
const names = new Set(regions.map(r => r.name));
for (const n of ['metal-wall-1','metal-wall-11','metal-wall-12','metal-wall-2','metal-wall-21','metal-wall-22','metal-wall-1-13','metal-wall-2-13','metal-wall-2-mid-2','metal-tiles-7-13','metal-tiles-7-mid-2','metal-tiles-11-1-13','metal-tiles-11-3-13','metal-tiles-12-4-13','metal-tiles-13-mid-3','metal-tiles-1-1-13']) {
  console.log(n.padEnd(24), names.has(n) ? 'EXISTS' : 'missing');
}
