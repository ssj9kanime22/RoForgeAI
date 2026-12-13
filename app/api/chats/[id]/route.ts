import { addMessage, deleteChat, getChat, listMessages, touchChat } from '@/lib/chats';
import { createTask, listTasks } from '@/lib/tasks';
import { assertProject } from '@/lib/projects';
import { fail, ok, readJson, route } from '@/lib/http';
import type { ChatImage, ChatMode } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  const chat = getChat(user.id, id);
  return ok({
    chat,
    messages: listMessages(id),
    tasks: listTasks(user.id, chat.projectId).filter((task) => task.chatId === id),
  });
});

export const POST = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const chat = getChat(user.id, id);
  const project = assertProject(user.id, chat.projectId);
  const body = await readJson<{ content?: string; mode?: ChatMode; images?: ChatImage[] }>(request);
  const content = String(body.content ?? '').trim();
  const images = Array.isArray(body.images) ? body.images.slice(0, 50) : [];
  if (!content && images.length === 0) return fail('Write a message or attach an image', 422);

  addMessage({ chatId: id, role: 'user', content: content || '(image reference only)', images });
  touchChat(id);
  const task = createTask({
    userId: user.id,
    projectId: chat.projectId,
    chatId: id,
    title: content.slice(0, 120) || 'Image analysis task',
    prompt: content,
    mode: body.mode ?? chat.mode,
    images,
  });
  return ok({ task, chat }, 201);
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  deleteChat(user.id, id);
  return ok({ ok: true });
});
