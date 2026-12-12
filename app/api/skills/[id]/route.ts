import { deleteSkill, updateSkill } from '@/lib/skills';
import { ok, readJson, route } from '@/lib/http';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const patch = await readJson<Record<string, unknown>>(request);
  const skill = updateSkill(user.id, id, patch as never);
  return ok({ skill });
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  deleteSkill(user.id, id);
  return ok({ ok: true });
});
