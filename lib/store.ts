import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Portable document store.
 *
 * RoForge ships with a zero-native-dependency JSON store so the exact same code
 * runs on the hosted website, on a self-hosted Node server and inside the
 * desktop app (where ROFORGE_DATA_DIR points at the OS app-data folder).
 * Tables are small documents; writes are atomic (tmp file + rename).
 */

export const DATA_DIR = process.env.ROFORGE_DATA_DIR
  ? path.resolve(process.env.ROFORGE_DATA_DIR)
  : path.join(process.cwd(), '.roforge-data');

export const ASSET_DIR = path.join(DATA_DIR, 'assets');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

type Row = { id: string };

const cache = new Map<string, Row[]>();

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(ASSET_DIR, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function tableFile(name: string) {
  return path.join(DATA_DIR, `${name}.json`);
}

export function newId(prefix = 'rf'): string {
  return `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
}

export function now(): string {
  return new Date().toISOString();
}

export function readTable<T = Row>(name: string): T[] {
  const cached = cache.get(name);
  if (cached) return cached as unknown as T[];
  ensureDirs();
  const file = tableFile(name);
  if (!fs.existsSync(file)) {
    cache.set(name, []);
    return [] as T[];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as T[];
    cache.set(name, parsed as unknown as Row[]);
    return parsed;
  } catch {
    // Corrupt table: preserve it and start from an empty table rather than crashing the app.
    const broken = `${file}.corrupt-${Date.now()}`;
    try {
      fs.renameSync(file, broken);
    } catch {
      /* ignore */
    }
    cache.set(name, []);
    return [] as T[];
  }
}

export function writeTable<T>(name: string, rows: T[]): void {
  ensureDirs();
  const file = tableFile(name);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2));
  fs.renameSync(tmp, file);
  cache.set(name, rows as unknown as Row[]);
}

export function insert<T extends { id: string }>(name: string, row: T): T {
  const rows = readTable<T>(name);
  rows.push(row);
  writeTable(name, rows);
  return row;
}

export function insertMany<T extends { id: string }>(name: string, newRows: T[]): T[] {
  const rows = readTable<T>(name);
  rows.push(...newRows);
  writeTable(name, rows);
  return newRows;
}

export function find<T = Row>(name: string, predicate: (row: T) => boolean): T[] {
  return readTable<T>(name).filter(predicate);
}

export function findOne<T = Row>(name: string, predicate: (row: T) => boolean): T | undefined {
  return readTable<T>(name).find(predicate);
}

export function update<T extends { id: string }>(name: string, id: string, patch: Partial<T>): T | undefined {
  const rows = readTable<T>(name);
  const index = rows.findIndex((r) => r.id === id);
  if (index === -1) return undefined;
  const next = { ...rows[index], ...patch } as T;
  rows[index] = next;
  writeTable(name, rows);
  return next;
}

export function remove<T = Row>(name: string, predicate: (row: T) => boolean): number {
  const rows = readTable<T>(name);
  const keep = rows.filter((r) => !predicate(r));
  const removed = rows.length - keep.length;
  if (removed > 0) writeTable(name, keep);
  return removed;
}

export function removeById(name: string, id: string): boolean {
  return remove<Row>(name, (row) => row.id === id) > 0;
}

export function nextSeq(name: string): number {
  return readTable<Row>(name).length + 1;
}

export function dataDirInfo() {
  ensureDirs();
  const tables = fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const stat = fs.statSync(path.join(DATA_DIR, f));
      return { table: f.replace(/\.json$/, ''), bytes: stat.size };
    });
  return {
    dataDir: DATA_DIR,
    assetDir: ASSET_DIR,
    persistent: Boolean(process.env.ROFORGE_DATA_DIR),
    tables,
    assets: fs.existsSync(ASSET_DIR) ? fs.readdirSync(ASSET_DIR).length : 0,
  };
}

export function backup(): string {
  ensureDirs();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = path.join(BACKUP_DIR, `roforge-backup-${stamp}.json`);
  const snapshot: Record<string, unknown> = {};
  for (const file of fs.readdirSync(DATA_DIR)) {
    if (file.endsWith('.json')) {
      snapshot[file] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
    }
  }
  fs.writeFileSync(target, JSON.stringify(snapshot));
  return target;
}
