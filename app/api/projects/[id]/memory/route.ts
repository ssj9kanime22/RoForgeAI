import { addMemory, assertProject, projectMemory } from '@/lib/projects';
import { ok, readJson, route } from '@/lib/http';
import type { MemoryEntry } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  assertProject(user.id, id);
  return ok({ memory: projectMemory(id) });
});

export const POST = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  assertProject(user.id, id);
  const body = await readJson<{ kind?: MemoryEntry['kind']; content?: string }>(request);
  const entry = addMemory(id, body.kind ?? 'note', String(body.content ?? ''));
  return ok({ entry }, 201);
});
