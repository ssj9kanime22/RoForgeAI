import { cancelTask, deleteTask, getTask, retryTask } from '@/lib/tasks';
import { fail, ok, readJson, route } from '@/lib/http';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  return ok({ task: getTask(user.id, id) });
});

export const POST = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const body = await readJson<{ action?: string }>(request);
  if (body.action === 'cancel') return ok({ task: cancelTask(user.id, id) });
  if (body.action === 'retry') return ok({ task: retryTask(user.id, id) });
  return fail('Unknown action — use cancel or retry', 422);
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  deleteTask(user.id, id);
  return ok({ ok: true });
});
