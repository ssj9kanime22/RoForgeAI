import { deletePath, getFileById, listVersions, restoreVersion, saveFile } from '@/lib/projects';
import { ok, readJson, route } from '@/lib/http';
import type { ScriptType } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const file = getFileById(user.id, id);
  const url = new URL(request.url);
  if (url.searchParams.get('versions') === '1') {
    return ok({ versions: listVersions(file.id) });
  }
  return ok({ file });
});

export const PATCH = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const file = getFileById(user.id, id);
  const body = await readJson<{ content?: string; label?: string; scriptType?: ScriptType }>(request);
  if (typeof body.content !== 'string') return ok({ error: 'content is required' }, 422);
  const saved = saveFile(file.id, body.content, { label: body.label, scriptType: body.scriptType });
  return ok({ file: saved });
});

export const POST = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const file = getFileById(user.id, id);
  const body = await readJson<{ restoreVersionId?: string }>(request);
  if (!body.restoreVersionId) return ok({ error: 'restoreVersionId is required' }, 422);
  const restored = restoreVersion(file.id, body.restoreVersionId);
  return ok({ file: restored });
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  const file = getFileById(user.id, id);
  const removed = deletePath(file.projectId, file.path);
  return ok({ removed });
});
