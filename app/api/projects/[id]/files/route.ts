import { assertProject, buildTree, createFolder, insertProjectFile, listFiles } from '@/lib/projects';
import { ok, readJson, route } from '@/lib/http';
import type { ProjectFile, ScriptType } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  assertProject(user.id, id);
  const files = listFiles(id);
  return ok({ files, tree: buildTree(files) });
});

export const POST = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  assertProject(user.id, id);
  const body = await readJson<{
    path?: string;
    content?: string;
    kind?: ProjectFile['kind'];
    scriptType?: ScriptType;
  }>(request);
  const path = String(body.path ?? '').trim();
  if (!path) return ok({ error: 'Path is required' }, 422);
  if (body.kind === 'folder') {
    const folder = createFolder(id, path);
    return ok({ file: folder }, 201);
  }
  const file = insertProjectFile(id, {
    path,
    content: body.content ?? '',
    kind: body.kind,
    scriptType: body.scriptType,
  });
  return ok({ file }, 201);
});
