import { createTask, listTasks } from '@/lib/tasks';
import { assertProject } from '@/lib/projects';
import { fail, ok, readJson, route } from '@/lib/http';
import type { ChatImage, ChatMode } from '@/lib/types';

export const GET = route(async (user, request) => {
  const url = new URL(request.url);
  const projectId = url.searchParams.get('projectId') ?? undefined;
  return ok({ tasks: listTasks(user.id, projectId) });
});

export const POST = route(async (user, request) => {
  const body = await readJson<{
    projectId?: string;
    chatId?: string;
    prompt?: string;
    title?: string;
    mode?: ChatMode;
    images?: ChatImage[];
  }>(request);
  const projectId = String(body.projectId ?? '');
  const prompt = String(body.prompt ?? '').trim();
  if (!projectId) return fail('projectId is required', 422);
  assertProject(user.id, projectId);
  if (!prompt) return fail('Describe the task for the AI', 422);
  const task = createTask({
    userId: user.id,
    projectId,
    chatId: body.chatId,
    title: body.title?.slice(0, 120) || prompt.slice(0, 120),
    prompt,
    mode: body.mode ?? 'build',
    images: body.images,
  });
  return ok({ task }, 201);
});
