/* W21-A2: floor variant/edge region availability check (headless). */
import { content } from '@/game/mindustry/core/content';
import '@/game/mindustry/world/world';
import { Items } from '@/game/mindustry/content/items';
import { StatusEffects } from '@/game/mindustry/content/statuses';
import { Liquids } from '@/game/mindustry/content/liquids';
import { Bullets } from '@/game/mindustry/entities/bullets';
import { UnitTypes } from '@/game/mindustry/content/units';
import { Blocks } from '@/game/mindustry/content/blocks';
import { FloorBlock } from '@/game/mindustry/content/blocks-def';
import { parseAatls } from '@/game/arc/graphics/region';
import { readFileSync } from 'node:fs';

const data = readFileSync('public/assets/sprites/sprites.aatls');
const { regions } = parseAatls(new Uint8Array(data));
const names = new Set(regions.map(r => r.name));

Items.load(); StatusEffects.load(); Liquids.load(); Bullets.load(); UnitTypes.load(); Blocks.load();
const blocks = content.byType(1) as Array<Record<string, unknown> & { name: string }>;
console.log('blocks loaded:', blocks.length);

let floors = 0;
const missing: string[] = [];
for (const b of blocks) {
  if (!(b instanceof FloorBlock)) continue;
  floors++;
  const v = b.variants as number;
  const autotile = b.autotile === true;
  const miss: string[] = [];
  if (v === 0) {
    if (!names.has(b.name)) miss.push(b.name);
  } else {
    for (let i = 1; i <= v; i++) if (!names.has(`${b.name}${i}`)) miss.push(`${b.name}${i}`);
  }
  if (miss.length > 0) missing.push(`${b.name} (variants=${v}${autotile ? ' autotile' : ''}): [${miss.join(', ')}]`);
}
console.log('FloorBlock-family blocks:', floors);
console.log('with MISSING main regions:', missing.length);
for (const m of missing) console.log('  !!', m);
