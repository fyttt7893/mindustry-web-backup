/**
 * zip-reader.ts — minimal zip archive reader for the mod loader.
 *
 * Java reference: arc.util.io.ZipFi (mods are read as zip roots by
 * mindustry.core.Mods#loadMod, Mods.java L1080 `new ZipFi(sourceFile)`).
 * The port re-uses the existing pure-TS RFC1951 decoder
 * (arc/util/inflate.ts inflateRaw — the same code paths-mods.ts uses for
 * its meta-only reader) instead of adding a dependency (fflate/jszip): the
 * project already ships a full DEFLATE implementation for save/schematic
 * reading, and a zip file is just a central directory of local entries.
 *
 * Supported: STORED (method 0) + DEFLATE (method 8) entries, UTF-8 names,
 * entries nested at any path (Java ZipFi resolves "mod.json" at the zip
 * root; some GitHub zipballs wrap everything in a "<repo>-<sha>/" folder —
 * resolveRoot() in Mods.java L1083 handles that, mirrored by
 * `findRootPrefix()` below).
 */

import { inflateRaw } from '@/game/arc/util/inflate';

/** A single extracted zip entry. */
export interface ZipEntry {
  /** full path inside the archive ('' root never appears — dirs skipped) */
  name: string;
  data: Uint8Array;
}

/** Parsed zip archive: entries keyed by full path name. */
export class ZipArchive {
  private readonly entries = new Map<string, ZipEntry>();

  /** Raw entry insertion (used by readZip). */
  add(entry: ZipEntry): void {
    this.entries.set(entry.name, entry);
  }

  /** Entry lookup by exact path; null when absent. */
  get(name: string): ZipEntry | null {
    return this.entries.get(name) ?? null;
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  /** All entry names (insertion = zip directory order). */
  names(): string[] {
    return [...this.entries.keys()];
  }

  /** All entries whose ROOT-RESOLVED path starts with the given directory
   * prefix (prefix 'sprites/' matches both 'sprites/a.png' and
   * '<wrapper>/sprites/a.png' — Java resolveRoot + folder scan). */
  entriesUnder(prefix: string): ZipEntry[] {
    const root = this.rootPrefix();
    const p = prefix.endsWith('/') ? prefix : `${prefix}/`;
    const out: ZipEntry[] = [];
    for (const entry of this.entries.values()) {
      const rel = root.length > 0 && entry.name.startsWith(root) ? entry.name.slice(root.length) : entry.name;
      if (rel.startsWith(p)) out.push({ name: rel, data: entry.data });
    }
    return out;
  }

  /**
   * Java Mods.resolveRoot: the common first path segment that wraps every
   * entry (GitHub zipballs put all files under "<repo>-<sha>/"), or '' when
   * files live at multiple roots (a normal mod zip).
   */
  rootPrefix(): string {
    const names = this.names().filter((n) => !n.endsWith('/'));
    if (names.length === 0) return '';
    const first = names[0]!;
    const slash = first.indexOf('/');
    if (slash === -1) return ''; // root-level file present → no wrapper
    const prefix = first.slice(0, slash + 1);
    return names.every((n) => n.startsWith(prefix)) ? prefix : '';
  }

  /** Path of `name` relative to the root prefix (resolveRoot equivalent). */
  rooted(name: string): string {
    const prefix = this.rootPrefix();
    return prefix.length > 0 && name.startsWith(prefix) ? name.slice(prefix.length) : name;
  }

  /** Entry by root-relative path (rooted('mod.json')). */
  getRooted(name: string): ZipEntry | null {
    return this.get(this.rootPrefix() + name);
  }

  /** Entry text (UTF-8); null when absent. */
  text(name: string): string | null {
    const entry = this.get(name);
    return entry === null ? null : new TextDecoder().decode(entry.data);
  }

  /** Entry bytes; null when absent. */
  bytes(name: string): Uint8Array | null {
    return this.get(name)?.data ?? null;
  }
}

/**
 * Parses a zip archive (EOCD → central directory → local headers).
 * Throws on structural damage; unknown compression methods are skipped
 * with a console warning (Java ZipFi throws — the mod loader catches and
 * turns that into a per-mod error, same behavior via parseModContent).
 */
export function readZip(data: Uint8Array): ZipArchive {
  if (data.length < 22) throw new Error('zip: archive too short');
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const archive = new ZipArchive();

  // End of Central Directory — scan backwards over the (<=64KB) comment.
  let eocd = -1;
  const scanStart = Math.max(0, data.length - 22 - 65_536);
  for (let i = data.length - 22; i >= scanStart; i--) {
    if (data[i] === 0x50 && data[i + 1] === 0x4b && data[i + 2] === 0x05 && data[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('zip: end of central directory not found');

  const entryCount = view.getUint16(eocd + 10, true);
  let ptr = view.getUint32(eocd + 16, true); // central directory offset

  for (let i = 0; i < entryCount; i++) {
    if (ptr + 46 > data.length
      || data[ptr] !== 0x50 || data[ptr + 1] !== 0x4b
      || data[ptr + 2] !== 0x01 || data[ptr + 3] !== 0x02) {
      throw new Error(`zip: corrupt central directory entry #${i}`);
    }
    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = new TextDecoder().decode(data.subarray(ptr + 46, ptr + 46 + nameLen));

    // directory entries end with '/' and carry no data
    if (!name.endsWith('/')) {
      if (localOffset + 30 > data.length
        || data[localOffset] !== 0x50 || data[localOffset + 1] !== 0x4b
        || data[localOffset + 2] !== 0x03 || data[localOffset + 3] !== 0x04) {
        throw new Error(`zip: corrupt local header for '${name}'`);
      }
      const lNameLen = view.getUint16(localOffset + 26, true);
      const lExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const raw = data.subarray(dataStart, dataStart + compressedSize);

      if (method === 0) {
        archive.add({ name, data: raw.subarray() });
      } else if (method === 8) {
        const [inflated] = inflateRaw(data, dataStart, compressedSize);
        archive.add({ name, data: inflated });
      } else {
        console.warn(`[mods] zip: skipping '${name}' (unsupported method ${method})`);
      }
    }

    ptr += 46 + nameLen + extraLen + commentLen;
  }

  return archive;
}
