/**
 * W23-G smoke — headless shim verification against the compiled test jar.
 * Boot-order imports first (launcher → ui → vanilla content) — the only bun
 * import order that survives the game module cycles (W21-A9b discovery).
 * Run: bun tmp-tests/w23g-shim-smoke.ts [jarPath]
 */
import '@/game/boot/launcher';
import '@/game/mindustry/ui/ui';
import { readFileSync } from 'node:fs';
import { Items } from '@/game/mindustry/content/items';
import { StatusEffects } from '@/game/mindustry/content/statuses';
import { Liquids } from '@/game/mindustry/content/liquids';
import { Bullets } from '@/game/mindustry/entities/bullets';
import { Blocks } from '@/game/mindustry/content/blocks';
import { readZip } from '@/game/mods/loader/zip-reader';
import { parseModJson, parseManifest } from '@/game/mods/loader/manifest';
import { findManifestEntry, parseModContent, registerModSprites, registerModSounds } from '@/game/mods/loader/content-parser';
import { META_FIELD_MATRIX, parseFullModMeta } from '@/game/mods/loader/java-shim/mod-meta-matrix';
import { analyzeJavaMod, classifyMod, javaShimSummaryLine, resolveMainClass } from '@/game/mods/loader/java-shim/java-shim';
import { tryScanClassFile } from '@/game/mods/loader/java-shim/class-scanner';

Items.load(); StatusEffects.load(); Liquids.load(); Bullets.load(); Blocks.load();

const jarPath = process.argv[2] ?? '/tmp/w23g-mod/shim-test-mod.jar';
const bytes = new Uint8Array(readFileSync(jarPath));

// --- 1. zip read + manifest (full field matrix) ---
const archive = readZip(bytes);
const metaEntry = findManifestEntry(archive);
if (metaEntry == null) { console.error('FAIL: no manifest'); process.exit(1); }
const raw = parseModJson(metaEntry.text);
const meta = parseFullModMeta(raw);
console.log('== mod.json full-field parse ==');
for (const row of META_FIELD_MATRIX) {
  const val = (meta as unknown as Record<string, unknown>)[row.key] ?? '(derived)';
  console.log(`  ${row.key.padEnd(18)} = ${JSON.stringify(val ?? null).slice(0, 58).padEnd(60)} [${row.support}]`);
}
const manifest = parseManifest(raw);

// --- 2. classification ---
const kind = classifyMod(manifest, archive, {
  metaFileName: metaEntry.name,
  hasScripts: archive.entriesUnder('scripts').some((e) => e.name.endsWith('.js')),
  hasContent: archive.entriesUnder('content').length > 0,
});
console.log(`\n== classification ==\n  kind = ${kind}, mainClass = ${resolveMainClass(manifest.name, manifest.main)}`);

// --- 3. raw class scan (direct) ---
const classBytes = archive.get('shimtest/ShimTestMod.class')!.data;
const scan = tryScanClassFile(classBytes, 'shimtest/ShimTestMod.class');
console.log('\n== raw .class scan ==');
console.log(`  valid=${scan.valid} version=${scan.javaVersion} this=${scan.thisClass} super=${scan.superClass}`);
console.log(`  methods=[${scan.methodNames.join(', ')}]`);
console.log(`  stringLiterals=[${scan.stringLiterals.map((s) => JSON.stringify(s)).join(', ')}]`);
console.log(`  gameRefs=[${scan.gameReferences.join(', ')}]`);

// --- 4. full shim report ---
const report = analyzeJavaMod(archive, manifest);
console.log('\n== java-shim report ==');
console.log(`  summary: ${javaShimSummaryLine(report)}`);
console.log(`  extendsMod=${report.extendsMod} hooks=${JSON.stringify(report.lifecycleHooks)} classes=${report.classCount} v=${report.maxJavaVersion}`);
console.log(`  api=${JSON.stringify(report.mindustryApi)}`);
for (const d of report.degradations) console.log(`  degr: ${d}`);

// --- 5. content parse (resource half) ---
const content = parseModContent(manifest.internalName, archive);
await registerModSprites(manifest.internalName, archive, content); // headless: counts only
await registerModSounds(archive, content); // headless: counts only
console.log('\n== resource half (content parse) ==');
console.log(`  items=${content.items} liquids=${content.liquids} blocks=${content.blocks} bullets=${content.bullets} sprites=${content.sprites} sounds=${content.sounds} bundleKeys=${content.bundleKeys} scripts=${content.scripts.length}`);
console.log(`  errors=${JSON.stringify(content.errors)} warnings=${content.warnings.length}`);

// verdicts
const ok =
  scan.valid && scan.superClass === 'mindustry/mod/Mod' &&
  report.extendsMod && report.lifecycleHooks.includes('init') && report.lifecycleHooks.includes('loadContent') &&
  kind === 'java-resource' &&
  content.blocks === 1 && content.sprites === 1 && content.sounds === 1 && content.bundleKeys === 2;
console.log(`\nSMOKE ${ok ? 'PASS' : 'FAIL'}`);
if (!ok) process.exit(1);
