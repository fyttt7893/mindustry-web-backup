import { readFileSync } from 'node:fs';
import { readZip } from '@/game/mods/loader/zip-reader';
import { scanClassFile } from '@/game/mods/loader/java-shim/class-scanner';
const archive = readZip(new Uint8Array(readFileSync('/tmp/w23g-mod/shim-test-mod.jar')));
console.log('names:', archive.names());
const entry = archive.get('shimtest/ShimTestMod.class');
console.log('entry?', entry != null, 'len', entry?.data.length);
if (entry) {
  try {
    const scan = scanClassFile(entry.data, 'shimtest/ShimTestMod.class');
    console.log('OK', JSON.stringify(scan, null, 1).slice(0, 1200));
  } catch (e) {
    console.log('THREW:', e instanceof Error ? e.message : String(e), (e as Error)?.stack?.split('\n').slice(0,4).join('\n'));
  }
}
