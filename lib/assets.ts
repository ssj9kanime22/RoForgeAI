import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR, find, findOne, insert, now, newId, remove, update } from './store';
import { HttpError } from './auth';
import type { Asset } from './types';

const TABLE = 'assets';
const ROOT = path.join(DATA_DIR, 'assets');

export const ASSET_CATEGORIES = [
  'image',
  'thumbnail',
  'icon',
  'model',
  'sound',
  'animation',
  'script',
  'template',
  'ui',
  'other',
] as const;

export const MAX_ASSET_BYTES = 32 * 1024 * 1024;

function categoryFor(mime: string, name: string): Asset['category'] {
  const ext = path.extname(name).toLowerCase();
  if (mime.startsWith('image/')) {
    if (/thumb|cover|banner/.test(name.toLowerCase())) return 'thumbnail';
    if (/icon/.test(name.toLowerCase())) return 'icon';
    return 'image';
  }
  if (mime.startsWith('audio/') || ['.mp3', '.ogg', '.wav', '.flac'].includes(ext)) return 'sound';
  if (['.obj', '.glb', '.gltf', '.fbx', '.rbxm', '.rbxmx'].includes(ext)) return 'model';
  if (['.rbxanim', '.json'].includes(ext) && /anim/i.test(name)) return 'animation';
  if (['.lua', '.luau'].includes(ext)) return 'script';
  return 'other';
}

function safeName(name: string): string {
  return path.basename(name).replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'asset';
}

export function listAssets(userId: string, filter: { projectId?: string; category?: string; q?: string } = {}) {
  const query = (filter.q ?? '').toLowerCase();
  return find<Asset>(
    TABLE,
    (asset) =>
      asset.userId === userId &&
      (!filter.projectId || asset.projectId === filter.projectId) &&
      (!filter.category || asset.category === filter.category) &&
      (!query || asset.name.toLowerCase().includes(query)),
  ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function assetPath(asset: Asset): string {
  return path.join(ROOT, asset.userId, asset.storageName ?? asset.fileName);
}

export async function saveAsset(
  userId: string,
  input: { name: string; mime: string; data: Buffer; projectId?: string | null; category?: Asset['category']; tags?: string[] },
): Promise<Asset> {
  if (input.data.length === 0) throw new HttpError('The uploaded file is empty', 422);
  if (input.data.length > MAX_ASSET_BYTES) throw new HttpError('Files are limited to 32 MB per upload', 413);
  const id = newId('ast');
  const name = safeName(input.name);
  const storageName = `${id}${path.extname(name) || ''}`;
  const dir = path.join(ROOT, userId);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, storageName), input.data);
  const asset: Asset = {
    id,
    userId,
    projectId: input.projectId ?? null,
    name,
    mime: input.mime || 'application/octet-stream',
    size: input.data.length,
    category: input.category ?? categoryFor(input.mime, name),
    storageName,
    fileName: storageName,
    favorite: false,
    tags: input.tags ?? [],
    meta: {},
    createdAt: now(),
  };
  insert(TABLE, asset);
  return asset;
}

export function getAsset(userId: string, id: string): Asset {
  const asset = findOne<Asset>(TABLE, (row) => row.id === id && row.userId === userId);
  if (!asset) throw new HttpError('Asset not found', 404);
  return asset;
}

export function updateAsset(userId: string, id: string, patch: { name?: string; favorite?: boolean; category?: Asset['category']; tags?: string[] }): Asset {
  const asset = getAsset(userId, id);
  const next = { ...asset, ...patch, name: patch.name ? safeName(patch.name) : asset.name };
  return update<Asset>(TABLE, id, next) ?? next;
}

export async function deleteAsset(userId: string, id: string): Promise<void> {
  const asset = getAsset(userId, id);
  remove(TABLE, (row) => row.id === id);
  await fs.promises.rm(assetPath(asset), { force: true });
}

export function randomAssetId(): string {
  return crypto.randomBytes(8).toString('hex');
}
