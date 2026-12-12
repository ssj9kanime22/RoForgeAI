import {
  assertProject,
  buildTree,
  deleteProject,
  getProject,
  listFiles,
  projectMemory,
  updateProject,
} from '@/lib/projects';
import { ok, readJson, route } from '@/lib/http';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  const project = assertProject(user.id, id);
  const files = listFiles(id);
  return ok({ project, files, tree: buildTree(files), memory: projectMemory(id) });
});

export const PATCH = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const body = await readJson<Record<string, unknown>>(request);
  const project = updateProject(user.id, id, body);
  return ok({ project });
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  deleteProject(user.id, id);
  return ok({ ok: true });
});

export const dynamic = 'force-dynamic';

export { getProject };
