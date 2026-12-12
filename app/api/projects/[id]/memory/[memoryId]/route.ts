import { assertProject, deleteMemory, updateMemory } from '@/lib/projects';
import { fail, ok, readJson, route } from '@/lib/http';

type Ctx = { params: Promise<{ id: string; memoryId: string }> };

export const PATCH = route<Ctx>(async (user, request, ctx) => {
  const { id, memoryId } = await ctx.params;
  assertProject(user.id, id);
  const body = await readJson<{ content?: string }>(request);
  if (typeof body.content !== 'string') return fail('content is required', 422);
  return ok({ entry: updateMemory(id, memoryId, body.content) });
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id, memoryId } = await ctx.params;
  assertProject(user.id, id);
  deleteMemory(id, memoryId);
  return ok({ ok: true });
});
