/**
 * static-check.ts — W23-HR static validation of the 15 community mods in
 * agent-ctx/modtests/ (bun, no game boot — pure zip + JSON walk).
 *
 * Usage: cd /home/z/my-project && bun agent-ctx/modtests/static-check.ts
 *
 * Per mod:
 *  1. manifest — mod.json/mod.hjson/mod.hmeta parse (Mods.java L34 metaFiles;
 *     strict-JSON-then-HJSON like the port's parseModJson), ModMeta field
 *     coverage (Mods.java L1411-1434: name/internalName/minGameVersion/
 *     displayName/author/description/subtitle/version/main/repo/dependencies/
 *     softDependencies/hidden/java/iosCompatible/texturescale/pregenerated/
 *     contentOrder/legacyCompatible), minGameVersion gate (isSupported).
 *     Unknown manifest keys are NOTEs, never failures — arc Json defaults
 *     ignoreUnknownFields=true (Json.java L37), so Java ignores them too.
 *  2. content schema — every content/{items,blocks,liquids,bullets}/*.json|
 *     .hjson entry must be a JSON object (Java readFields throws "Expecting
 *     an object" otherwise, ContentParser.java L1272), and every field:
 *      a. name lookup in java-fields-typed.json (javap hierarchy walk — arc
 *         Json sets public fields reflectively, ContentParser.java L1268-
 *         1335) ∪ parser-special keys ("type" stripped L1262, "research"
 *         removed L1270, "name"/"description"/"details" readBundle L939-961,
 *         "consumes" readBlockConsumers L523-575). Unknown name = WARN —
 *         ContentParser.java L58 ignoreUnknownFields=true → L1278-1281
 *         warn-and-continue, never a failure.
 *      b. value type checked against the javap-declared Java field type with
 *         arc JsonValue conversion semantics (arc/arc-core/.../JsonValue.java
 *         L184-284):
 *           int/long/float/double: number|boolean|string-parseable OK (bool →
 *             0/1, L212); null/object/array = ERR (typeMismatch).
 *           boolean: boolean|number|string OK (L276-284); null/object/array ERR.
 *           String: string|number|boolean OK (L184-196); object/array ERR.
 *           other types (enums/arrays/Seq/ObjectMap/Color…): unchecked.
 *  3. resource inventory (items/blocks/liquids/bullets files, sprites,
 *     sprites-override, sounds, music, bundles, scripts) for the matrix.
 *
 * Verdict: PASS (0 ERR) / FAIL (reason list). Writes static-check.json.
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { readZip } from '@/game/mods/loader/zip-reader';
import { parseModJson, parseManifest, isSupported } from '@/game/mods/loader/manifest';

const MODS_DIR = dirname(new URL(import.meta.url).pathname);
const OUT = join(MODS_DIR, 'static-check.json');

// ---- Java anchors ---------------------------------------------------------

/** Mods.java L34 metaFiles (content mods), priority order. */
const META_FILES = ['mod.json', 'mod.hjson', 'mod.hmeta'];

/** Mods.java L1411-1434 — every ModMeta field. */
const MODMETA_FIELDS = [
  'name', 'internalName', 'minGameVersion', 'displayName', 'author', 'description',
  'subtitle', 'version', 'main', 'repo', 'dependencies', 'softDependencies', 'hidden',
  'java', 'iosCompatible', 'texturescale', 'pregenerated', 'contentOrder', 'legacyCompatible',
];

/** javap hierarchy-walked typed matrix (extract-java-typed.py). */
const TYPED: Record<string, Record<string, string>> =
  JSON.parse(readFileSync(join(MODS_DIR, 'java-fields-typed.json'), 'utf8'));

/** ContentParser.java handles these keys OUTSIDE readFields:
 *  "type" stripped (L1262), "research" removed (L1270), "name"/"description"/
 *  "details" consumed by readBundle (L939-961), "consumes" read by
 *  readBlockConsumers (L523-575). */
const PARSER_SPECIAL_KEYS = new Set(['type', 'research', 'name', 'description', 'details', 'consumes']);

/** ContentParser.java L1438 resolve(): capitalize a lower-case first letter. */
function capitalizeFirst(typeName: string): string {
  return typeName.length > 0 && typeName[0] === typeName[0]!.toLowerCase() && typeName[0] !== typeName[0]!.toUpperCase()
    ? typeName[0]!.toUpperCase() + typeName.slice(1)
    : typeName;
}

// ---- per-field type check (arc JsonValue.java L184-284) -------------------

interface TypeIssue { file: string; field: string; javaType: string; issue: string }

function checkFieldType(field: string, javaType: string, value: unknown): string | null {
  const simple = javaType.split('.').pop() ?? javaType;
  const kind = typeof value;
  if (simple === 'int' || simple === 'long' || simple === 'float' || simple === 'double') {
    // JsonValue.asFloat/asInt/… L204-273: number OK, boolean → 0/1 (L212),
    // string → parseFloat (throws on garbage), null/object/array → typeMismatch.
    if (kind === 'number' || kind === 'boolean') return null;
    if (kind === 'string') {
      return Number.isFinite(Number((value as string).trim())) && (value as string).trim().length > 0
        ? null
        : `number field '${field}' got non-numeric string '${String(value)}' (Float.parseFloat throws)`;
    }
    return `number field '${field}' got ${kind} (JsonValue typeMismatch)`;
  }
  if (simple === 'boolean') {
    // L276-284: bool/string/number OK; null/object/array → typeMismatch.
    if (kind === 'boolean' || kind === 'number' || kind === 'string') return null;
    return `boolean field '${field}' got ${kind} (JsonValue typeMismatch)`;
  }
  if (javaType === 'java.lang.String') {
    // L184-196: string/number/boolean/null OK; object/array → typeMismatch.
    if (kind === 'string' || kind === 'number' || kind === 'boolean' || value === null) return null;
    return `String field '${field}' got ${kind} (JsonValue typeMismatch)`;
  }
  return null; // enums / arrays / Seq / ObjectMap / Color / content refs: unchecked
}

// ---- schema walk -----------------------------------------------------------

interface ContentWalk {
  entries: number;
  unknownFields: { file: string; field: string; class: string }[];
  typeErrors: TypeIssue[];
  parseErrors: { file: string; error: string }[];
  unknownBlockTypes: string[];
  unknownBulletTypes: string[];
}

const FOLDERS: { folder: string; kind: 'item' | 'block' | 'liquid' | 'bullet'; baseClass: string }[] = [
  { folder: 'items', kind: 'item', baseClass: 'Item' },
  { folder: 'blocks', kind: 'block', baseClass: 'Block' },
  { folder: 'liquids', kind: 'liquid', baseClass: 'Liquid' },
  { folder: 'bullets', kind: 'bullet', baseClass: 'BulletType' },
];

function walkContent(archive: ReturnType<typeof readZip>, walk: ContentWalk): void {
  for (const { folder, kind, baseClass } of FOLDERS) {
    const entries = archive.entriesUnder(`content/${folder}`).filter((e) => /\.(json|hjson)$/i.test(e.name));
    for (const entry of entries) {
      const file = `content/${folder}/${entry.name.split('/').pop()}`;
      let value: unknown;
      try {
        value = parseModJson(new TextDecoder().decode(entry.data));
      } catch (e) {
        walk.parseErrors.push({ file, error: e instanceof Error ? e.message : String(e) });
        continue;
      }
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        walk.parseErrors.push({ file, error: 'top-level entry is not an object (Java readFields throws, ContentParser.java L1272)' });
        continue;
      }
      walk.entries++;
      const rec = value as Record<string, unknown>;

      // resolve the effective class (Java "type" key + L1438 capitalize)
      let className = baseClass;
      if (typeof rec['type'] === 'string') {
        const resolved = capitalizeFirst(rec['type'] as string);
        if (kind === 'block') {
          className = resolved in TYPED ? resolved : baseClass;
          if (!(resolved in TYPED)) walk.unknownBlockTypes.push(resolved);
        } else if (kind === 'liquid') {
          className = baseClass; // Liquid/CellLiquid share the matrix
        } else if (kind === 'bullet') {
          className = resolved in TYPED ? resolved : baseClass;
          if (!(resolved in TYPED)) walk.unknownBulletTypes.push(resolved);
        }
      }
      const matrix = TYPED[className] ?? {};

      for (const [field, raw] of Object.entries(rec)) {
        if (PARSER_SPECIAL_KEYS.has(field)) continue;
        const javaType = matrix[field];
        if (javaType === undefined) {
          // ContentParser.java L58 ignoreUnknownFields=true → L1278-1281 warn.
          walk.unknownFields.push({ file, field, class: className });
          continue;
        }
        const issue = checkFieldType(field, javaType, raw);
        if (issue !== null) walk.typeErrors.push({ file, field, javaType, issue });
      }
    }
  }
}

// ---- per-mod ----------------------------------------------------------------

interface ModCheck {
  file: string;
  displayName: string;
  internalName: string;
  metaFile: string;
  minGameVersion: string;
  versionSupported: boolean;
  manifestFields: string[];
  unknownManifestKeys: string[];
  contentFiles: number;
  inventory: Record<string, number>;
  patchedVanillaNames: string[]; // content names matching vanilla (Java locate L1100-1103)
  unknownFields: number;
  unknownFieldSamples: string[];
  unknownBlockTypes: string[];
  typeErrors: TypeIssue[];
  parseErrors: { file: string; error: string }[];
  /** vanilla names patched by this mod — taken from the headless full-registry
   *  run (agent-ctx/modtest-runner.ts → static-matrix.json `patched`), which
   *  resolves names against the live port content registry. */
  patchedVanillaNames: string[];
  verdict: 'PASS' | 'FAIL';
  reasons: string[];
}

function main(): void {
  const zips = readdirSync(MODS_DIR).filter((f) => f.endsWith('.zip')).sort();
  // vanilla-patch names per file — from the headless full-registry run
  // (modtest-runner.ts), whose static-matrix.json `patched` lists were
  // resolved against the live port content registry.
  const registryRun: { reports: { file: string; patched: string[] }[] } =
    JSON.parse(readFileSync(join(MODS_DIR, 'static-matrix.json'), 'utf8'));
  const patchedByFile = new Map<string, string[]>(
    registryRun.reports.map((r) => [r.file, r.patched ?? []]),
  );

  const checks: ModCheck[] = [];
  for (const file of zips) {
    const data = new Uint8Array(readFileSync(join(MODS_DIR, file)));
    const check: ModCheck = {
      file, displayName: '', internalName: '', metaFile: '', minGameVersion: '', versionSupported: true,
      manifestFields: [], unknownManifestKeys: [], contentFiles: 0, inventory: {},
      patchedVanillaNames: [], unknownFields: 0, unknownFieldSamples: [], unknownBlockTypes: [],
      typeErrors: [], parseErrors: [], verdict: 'PASS', reasons: [],
    };
    try {
      const archive = readZip(data);

      // -- 1. manifest
      let metaEntry: { name: string; text: string } | null = null;
      for (const name of META_FILES) {
        const entry = archive.getRooted(name) ?? archive.get(name);
        if (entry != null) { metaEntry = { name, text: new TextDecoder().decode(entry.data) }; break; }
      }
      if (metaEntry == null) {
        check.verdict = 'FAIL';
        check.reasons.push('no mod.json/mod.hjson/mod.hmeta at zip root (Mods.java L34 metaFiles)');
        checks.push(check);
        continue;
      }
      check.metaFile = metaEntry.name;
      const raw = parseModJson(metaEntry.text);
      const manifest = parseManifest(raw);
      check.displayName = manifest.displayName;
      check.internalName = manifest.internalName;
      check.minGameVersion = manifest.minGameVersion;
      check.versionSupported = isSupported(manifest);
      check.manifestFields = Object.keys(raw);
      check.unknownManifestKeys = Object.keys(raw).filter((k) => !MODMETA_FIELDS.includes(k));

      // -- 2. content schema walk
      const walk: ContentWalk = {
        entries: 0, unknownFields: [], typeErrors: [], parseErrors: [],
        unknownBlockTypes: [], unknownBulletTypes: [],
      };
      walkContent(archive, walk);
      check.contentFiles = walk.entries;
      check.unknownFields = walk.unknownFields.length;
      const samples = walk.unknownFields.slice(0, 5).map((u) => `${u.field}@${u.class}`);
      check.unknownFieldSamples = samples;
      check.unknownBlockTypes = [...new Set(walk.unknownBlockTypes)];
      check.typeErrors = walk.typeErrors;
      check.parseErrors = walk.parseErrors;

      // -- 3. resource inventory (for the matrix report)
      for (const dir of ['sprites', 'sprites-override', 'sounds', 'music', 'bundles', 'scripts']) {
        check.inventory[dir] = archive.entriesUnder(dir).length;
      }

      // -- 4. vanilla patch names (from the registry run above)
      check.patchedVanillaNames = patchedByFile.get(file) ?? [];

      // -- verdict (version gate is a SKIP reason, not a FAIL)
      if (check.parseErrors.length > 0) {
        check.verdict = 'FAIL';
        check.reasons.push(`${check.parseErrors.length} unparseable content file(s): ${check.parseErrors.map((p) => `${p.file}: ${p.error.slice(0, 60)}`).join('; ')}`);
      }
      if (check.typeErrors.length > 0) {
        check.verdict = 'FAIL';
        check.reasons.push(`${check.typeErrors.length} Java type violation(s): ${check.typeErrors.slice(0, 3).map((t) => t.issue).join('; ')}`);
      }
    } catch (e) {
      check.verdict = 'FAIL';
      check.reasons.push(`archive error: ${e instanceof Error ? e.message : String(e)}`);
    }
    checks.push(check);
  }

  // ---- report ----
  const width = 44;
  console.log(`\n=== W23-HR static check — ${checks.length} mods ===`);
  for (const c of checks) {
    const line = (c.verdict === 'PASS' ? 'PASS' : 'FAIL') + (c.versionSupported ? '' : '|ver-gate')
      + ` ${c.file.padEnd(width - 12).slice(0, width - 12)} ${c.metaFile.padEnd(9)} `
      + `mgv=${(c.minGameVersion || '0').padEnd(7)} files=${c.contentFiles} `
      + `unknown=${c.unknownFields} typeErr=${c.typeErrors.length} parseErr=${c.parseErrors.length}`;
    console.log(line);
    if (c.parseErrors.length > 0) for (const p of c.parseErrors.slice(0, 3)) console.log(`      ! ${p.file}: ${p.error.slice(0, 120)}`);
    if (c.typeErrors.length > 0) for (const t of c.typeErrors.slice(0, 3)) console.log(`      ! ${t.file} ${t.field}: ${t.issue}`);
    if (c.unknownFields > 0) console.log(`      ~ unknown (Java-warns): ${c.unknownFieldSamples.join(', ')}${c.unknownFields > 5 ? ` …(+${c.unknownFields - 5})` : ''}`);
    if (c.unknownBlockTypes.length > 0) console.log(`      ~ block types outside matrix: ${c.unknownBlockTypes.slice(0, 8).join(', ')}`);
    if (c.unknownManifestKeys.length > 0) console.log(`      ~ manifest keys outside ModMeta (Java ignores): ${c.unknownManifestKeys.join(', ')}`);
  }
  const pass = checks.filter((c) => c.verdict === 'PASS').length;
  console.log(`\n[static-check] ${pass}/${checks.length} PASS`);

  writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), mods: checks }, null, 1));
  console.log(`[static-check] wrote ${OUT}`);
}

main();
