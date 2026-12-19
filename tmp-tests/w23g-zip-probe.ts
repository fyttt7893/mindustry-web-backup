import { readFileSync } from 'node:fs';
import { readZip } from '@/game/mods/loader/zip-reader';
const paths = process.argv.slice(2);
if (paths.length === 0) paths.push('/tmp/w23g-mod/shim-test-mod.jar', '/tmp/mods-test/ColoredBridges.jar');
for (const path of paths) {
  try {
    const t0 = performance.now();
    const archive = readZip(new Uint8Array(readFileSync(path)));
    const names = archive.names();
    const meta = names.find((n) => /^(mod\.hjson|mod\.json)$/.test(n.split('/').pop() ?? ''));
    const classes = names.filter((n) => n.endsWith('.class')).length;
    const sprites = names.filter((n) => n.startsWith('sprites')).length;
    const content = names.filter((n) => n.startsWith('content')).length;
    console.log(`${path.split('/').pop()}: OK ${names.length} entries in ${(performance.now() - t0).toFixed(0)}ms; meta=${meta ?? '(none)'}; classes=${classes} sprites=${sprites} content=${content}`);
    const modJson = archive.getRooted('mod.json') ?? archive.getRooted('mod.hjson');
    if (modJson) console.log('  meta:', new TextDecoder().decode(modJson.data).split('\n').slice(0, 12).join(' | ').slice(0, 300));
  } catch (e) {
    console.log(`${path}: FAIL ${e instanceof Error ? e.message : e}`);
  }
}
