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
import { analyzeJavaMod, classifyMod, javaShimSummaryLine } from '@/game/mods/loader/java-shim/java-shim';

Items.load(); StatusEffects.load(); Liquids.load(); Bullets.load(); Blocks.load();

for (const jar of ['/tmp/mods-test/ColoredBridges.jar', '/tmp/w23g-mod/shim-test-streamed.jar']) {
  console.log(`\n===== ${jar.split('/').pop()}`);
  const archive = readZip(new Uint8Array(readFileSync(jar)));
  const metaEntry = findManifestEntry(archive)!;
  const manifest = parseManifest(parseModJson(metaEntry.text));
  const kind = classifyMod(manifest, archive, {
    metaFileName: metaEntry.name,
    hasScripts: archive.entriesUnder('scripts').some((e) => e.name.endsWith('.js')),
    hasContent: archive.entriesUnder('content').length > 0,
  });
  const report = analyzeJavaMod(archive, manifest);
  console.log(`kind=${kind} internal=${manifest.internalName} v=${manifest.version} hidden=${manifest.hidden} minGame=${manifest.minGameVersion}`);
  console.log(`summary: ${javaShimSummaryLine(report)}`);
  console.log(`extendsMod=${report.extendsMod} isPlugin=${report.isPlugin} hooks=${JSON.stringify(report.lifecycleHooks)} classes=${report.classCount} java=${report.maxJavaVersion}`);
  console.log(`api=${JSON.stringify(report.mindustryApi)}`);
  console.log(`stringHints(first 6)=${JSON.stringify(report.stringHints.slice(0, 6))}`);
  const content = parseModContent(manifest.internalName, archive);
  await registerModSprites(manifest.internalName, archive, content);
  await registerModSounds(archive, content);
  console.log(`resources: sprites=${content.sprites} sounds=${content.sounds} blocks=${content.blocks} bundleKeys=${content.bundleKeys} errors=${content.errors.length}`);
  for (const d of report.degradations) console.log(`  degr: ${d}`);
  for (const w of content.warnings.slice(0, 6)) console.log(`  warn: ${w}`);
}
