import { parseAatls } from '@/game/arc/graphics/region';
import { readFileSync } from 'node:fs';
const data = readFileSync('public/assets/sprites/sprites.aatls');
const { regions } = parseAatls(new Uint8Array(data));
const hits = regions.filter(r => r.name.includes('etal-tiles-2') || r.name.startsWith('metal-tiles-2')).map(r => r.name).sort();
console.log(hits.join('\n'));
