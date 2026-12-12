import { assertProject } from '@/lib/projects';
import { createChat, listChats } from '@/lib/chats';
import { ok, readJson, route } from '@/lib/http';
import type { ChatMode } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  assertProject(user.id, id);
  return ok({ chats: listChats(user.id, id) });
});

export const POST = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  assertProject(user.id, id);
  const body = await readJson<{ title?: string; mode?: ChatMode }>(request);
  const chat = createChat(user.id, id, String(body.title ?? 'New conversation'), body.mode ?? 'plan');
  return ok({ chat }, 201);
});
