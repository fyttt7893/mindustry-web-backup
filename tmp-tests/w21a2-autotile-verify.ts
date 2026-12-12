/* W21-A2: autotile floor/wall cache verification (headless).
 * Builds a 6×6 world: metal-tiles-2 floor everywhere, a 2×2 metal-tiles-5
 * patch (boundary bits), a 3×3 metal-wall-1 block patch, plus a stone strip
 * (non-autotile control). Rebuilds the FloorRenderer chunk cache and asserts
 * the recorded region names match Java Floor.drawMain's autotile branch
 * (Floor.java L258-273) / StaticWall.drawBase (StaticWall.java L41-55):
 * every tile emits exactly one bitmask quad (metal-tiles-N-<bit>), middles
 * pick bit 13, and no tile is skipped (the pre-fix black-gap bug). */
import { content } from '@/game/mindustry/core/content';
import { Core } from '@/game/core';
import '@/game/mindustry/world/world';
import { Items } from '@/game/mindustry/content/items';
import { StatusEffects } from '@/game/mindustry/content/statuses';
import { Liquids } from '@/game/mindustry/content/liquids';
import { Bullets } from '@/game/mindustry/entities/bullets';
import { UnitTypes } from '@/game/mindustry/content/units';
import { Blocks } from '@/game/mindustry/content/blocks';
import { blockrenderer } from '@/game/mindustry/graphics/blockrenderer';
import { world } from '@/game/mindustry/world/world';
import { Tile } from '@/game/mindustry/world/tile';
import { Draw } from '@/game/arc/graphics/batch';
import { parseAatls, TextureAtlas, type AtlasRegion } from '@/game/arc/graphics/region';
import { CacheLayer } from '@/game/mindustry/world/block';
import { readFileSync } from 'node:fs';

// ── fake atlas from the real .aatls (regions only, no GL) ───────────────────
const data = readFileSync('public/assets/sprites/sprites.aatls');
const { regions } = parseAatls(new Uint8Array(data));
const map = new Map<string, AtlasRegion>();
for (const r of regions) map.set(r.name, r);
const fakeAtlas = {
  regions, textures: [],
  opt: (n: string) => map.get(n) ?? null,
  has: (n: string) => map.has(n),
  find: (n: string) => map.get(n) ?? map.get('error')!,
  findOr: (n: string) => map.get(n) ?? map.get('error')!,
  error: map.get('error') ?? null,
} as unknown as TextureAtlas;
Core.atlas = fakeAtlas;
Draw.scl = 0.25; // renderer.initGL computes 1/scale_marker.width = 1/4

Items.load(); StatusEffects.load(); Liquids.load(); Bullets.load(); UnitTypes.load(); Blocks.load();

// ── world: 6×6, metal-tiles-2 base, 2×2 metal-tiles-5 patch at (1,1),
//    3×3 metal-wall-1 at (3,3)..(5,5), stone control strip row y=0 x=4..5? ──
const W = 6, H = 6;
world.loadGenerator(W, H, (tiles) => {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let floor = Blocks.metalTiles2;
      if (x >= 1 && x <= 2 && y >= 1 && y <= 2) floor = Blocks.metalTiles5;
      let block = Blocks.air;
      if (x >= 3 && x <= 5 && y >= 3 && y <= 5) block = Blocks.metalWall1;
      tiles.set(x, y, new Tile(x, y, floor, Blocks.air, block));
    }
  }
});

// reload may or may not have run via WorldLoadEvent; force it explicitly
blockrenderer.floor.reload();
blockrenderer.debugRecordNames = true;
blockrenderer.floor.cacheChunk(0, 0);
blockrenderer.debugRecordNames = false;

type Cell = ( { segments: unknown[]; quads: number; debugNames?: string[] } | null )[];
const cache = (blockrenderer.floor as unknown as { cache: Cell[][][] }).cache;
const normal = cache[0]![0]![CacheLayer.normal as number]!;
const walls = cache[0]![0]![CacheLayer.walls as number]!;

let fails = 0;
const check = (cond: boolean, msg: string): void => { if (!cond) { fails++; console.log('  FAIL:', msg); } };

// normal layer: 36 floor tiles, every one a metal-tiles bitmask quad
const names = normal.debugNames ?? [];
console.log('normal-layer quads:', normal.quads, 'sample:', names.slice(0, 6).join(', '));
check(normal.quads === 36, `expected 36 floor quads, got ${normal.quads}`);
for (const n of names) check(/^metal-tiles-(2|5)-\d+$/.test(n), `non-bitmask region recorded: ${n}`);
// fully surrounded metal-tiles-2 tile (0,0)? neighbors: (1,0) mt2, (0,1) mt2 → NOT fully surrounded.
// middle of mt2 region: none fully interior here (6x6 with patches) — bit values vary; assert no skipped tile:
check(names.length === 36, `every tile recorded (got ${names.length}/36) — skipped tiles = black gaps`);

// walls layer: 9 metal-wall-1 tiles, all bitmask quads, middle (4,4) → bit 13
const wnames = walls.debugNames ?? [];
console.log('walls-layer quads:', walls.quads, 'sample:', wnames.join(', '));
check(walls.quads === 9, `expected 9 wall quads, got ${walls.quads}`);
for (const n of wnames) check(/^metal-wall-1-\d+$/.test(n), `non-bitmask wall region: ${n}`);
const idx44 = 3 + 3 * W; // tile (4,4) is the 10th set tile in iteration order? compute properly:
// tiles were set in y-major order; wall patch tiles in order: (3,3),(4,3),(5,3),(3,4),(4,4),(5,4),(3,5),(4,5),(5,5)
check(wnames[4] === 'metal-wall-1-13', `interior wall (4,4) should use bit 13, got ${wnames[4]}`);

// ── control: stone floor still uses variants; and a big metal-tiles-2 field
//    interior picks 13 ────────────────────────────────────────────────────────
world.loadGenerator(W, H, (tiles) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles.set(x, y, new Tile(x, y, Blocks.stone, Blocks.air, Blocks.air));
});
blockrenderer.debugRecordNames = true;
blockrenderer.floor.cacheChunk(0, 0);
blockrenderer.debugRecordNames = false;
const stone = cache[0]![0]![CacheLayer.normal as number]!;
console.log('stone control quads:', stone.quads, 'sample:', (stone.debugNames ?? []).slice(0, 4).join(', '));
check(stone.quads === 36, `stone: 36 quads expected, got ${stone.quads}`);
for (const n of stone.debugNames ?? []) check(/^stone[123]$/.test(n), `stone variant expected, got ${n}`);

// full interior autotile field → every tile bit 13 (all 8 neighbors same blend group)
world.loadGenerator(W, H, (tiles) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles.set(x, y, new Tile(x, y, Blocks.metalTiles2, Blocks.air, Blocks.air));
});
blockrenderer.debugRecordNames = true;
blockrenderer.floor.cacheChunk(0, 0);
blockrenderer.debugRecordNames = false;
const full = cache[0]![0]![CacheLayer.normal as number]!;
const fnames = full.debugNames ?? [];
console.log('full-field quads:', full.quads, 'unique:', [...new Set(fnames)].join(', '));
check(full.quads === 36, `full field: 36 quads expected, got ${full.quads}`);
check(fnames.filter(n => n === 'metal-tiles-2-13').length === 16, `16 interior tiles should be bit 13, got ${fnames.filter(n => n === 'metal-tiles-2-13').length}`);
// edge/corner tiles: bits < 13 values (e.g. 36/39/3 etc.)
check(fnames.every(n => /^metal-tiles-2-\d+$/.test(n)), 'all bitmask regions');

console.log(fails === 0 ? 'ALL CHECKS PASSED' : `${fails} CHECKS FAILED`);
process.exit(fails === 0 ? 0 : 1);
