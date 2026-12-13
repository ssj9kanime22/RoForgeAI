import { find, findOne, insert, now, newId, remove, update } from './store';
import { runAgent } from './agent';
import { addMessage } from './chats';
import { assertProject } from './projects';
import type { ChatImage, ChatMode, Task, TaskLog } from './types';

const TABLE = 'tasks';
const MAX_LOGS = 500;

export interface CreateTaskInput {
  userId: string;
  projectId: string;
  chatId?: string;
  title: string;
  prompt: string;
  mode: ChatMode;
  images?: ChatImage[];
  messageId?: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __roforgeWorker: { timer: NodeJS.Timeout; busy: boolean } | undefined;
}

export function createTask(input: CreateTaskInput): Task {
  const task: Task = {
    id: newId('tsk'),
    userId: input.userId,
    projectId: input.projectId,
    chatId: input.chatId,
    type: 'agent',
    title: input.title.slice(0, 160) || 'AI task',
    status: 'queued',
    progress: 0,
    logs: [{ at: now(), message: 'Task queued', level: 'info' }],
    createdAt: now(),
    updatedAt: now(),
    payload: {
      prompt: input.prompt,
      mode: input.mode,
      images: input.images,
      messageId: input.messageId,
    },
  };
  insert(TABLE, task);
  ensureWorker();
  return task;
}

export function listTasks(userId: string, projectId?: string): Task[] {
  return find<Task>(TABLE, (task) => task.userId === userId && (!projectId || task.projectId === projectId)).sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt),
  );
}

export function getTask(userId: string, id: string): Task {
  const task = findOne<Task>(TABLE, (row) => row.id === id && row.userId === userId);
  if (!task) throw new Error('Task not found');
  return task;
}

export function appendLog(taskId: string, message: string, level: TaskLog['level'] = 'info'): void {
  const task = findOne<Task>(TABLE, (row) => row.id === taskId);
  if (!task) return;
  const logs = [...task.logs, { at: now(), message: message.slice(0, 2000), level }].slice(-MAX_LOGS);
  update<Task>(TABLE, taskId, { logs, updatedAt: now() });
}

export function setProgress(taskId: string, progress: number): void {
  update<Task>(TABLE, taskId, { progress: Math.max(0, Math.min(100, Math.round(progress))), updatedAt: now() });
}

export function cancelTask(userId: string, id: string): Task {
  const task = getTask(userId, id);
  if (task.status === 'completed' || task.status === 'failed') return task;
  const updated = update<Task>(TABLE, id, {
    status: 'cancelled',
    updatedAt: now(),
    logs: [...task.logs, { at: now(), message: 'Cancellation requested', level: 'warn' }],
  }) as Task;
  return updated;
}

export function retryTask(userId: string, id: string): Task {
  const task = getTask(userId, id);
  if (task.status === 'queued' || task.status === 'running') return task;
  return createTask({
    userId,
    projectId: task.projectId,
    chatId: task.chatId,
    title: `Retry: ${task.title}`,
    prompt: task.payload.prompt ?? task.title,
    mode: task.payload.mode ?? 'build',
    images: task.payload.images,
  });
}

export function deleteTask(userId: string, id: string): void {
  getTask(userId, id);
  remove(TABLE, (row) => row.id === id);
}

async function execute(task: Task): Promise<void> {
  const started = update<Task>(TABLE, task.id, {
    status: 'running',
    progress: 5,
    updatedAt: now(),
    logs: [...task.logs, { at: now(), message: 'Task started', level: 'info' }],
  }) as Task;

  const callbacks = {
    log: (message: string, level: TaskLog['level'] = 'info') => appendLog(started.id, message, level),
    progress: (value: number, label?: string) => {
      setProgress(started.id, value);
      if (label) appendLog(started.id, label, 'info');
    },
    isCancelled: () => {
      const current = findOne<Task>(TABLE, (row) => row.id === started.id);
      return current?.status === 'cancelled';
    },
  };

  try {
    const project = assertProject(started.userId, started.projectId);
    const result = await runAgent({
      userId: started.userId,
      projectId: started.projectId,
      projectName: project.name,
      projectDescription: project.description,
      prompt: started.payload.prompt ?? started.title,
      mode: started.payload.mode ?? 'build',
      images: started.payload.images,
      callbacks,
    });

    if (started.chatId) {
      addMessage({
        chatId: started.chatId,
        role: 'assistant',
        content: result.summary,
        taskId: started.id,
      });
    }

    const current = findOne<Task>(TABLE, (row) => row.id === started.id);
    update<Task>(TABLE, started.id, {
      status: 'completed',
      progress: 100,
      result: result.summary,
      updatedAt: now(),
      payload: {
        ...started.payload,
        filesChanged: result.filesChanged,
        skillsUsed: result.skillsUsed,
      },
      logs: [
        ...(current?.logs ?? []),
        { at: now(), message: `Completed in ${result.steps} step(s). ${result.filesChanged.length} file change(s).`, level: 'info' as const },
      ].slice(-MAX_LOGS),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Task failed';
    const cancelled = /cancel/i.test(message) && message.length < 40;
    const current = findOne<Task>(TABLE, (row) => row.id === started.id);
    update<Task>(TABLE, started.id, {
      status: cancelled ? 'cancelled' : 'failed',
      error: cancelled ? undefined : message,
      updatedAt: now(),
      logs: [...(current?.logs ?? []), { at: now(), message, level: cancelled ? ('warn' as const) : ('error' as const) }].slice(-MAX_LOGS),
    });
    if (started.chatId && !cancelled) {
      addMessage({
        chatId: started.chatId,
        role: 'assistant',
        content: `Task failed: ${message}`,
        taskId: started.id,
      });
    }
  }
}

/**
 * Background worker. Runs inside the Next.js server process (single instance on
 * RoForge hosting, or the desktop app's local server), which is why tasks keep
 * running across tab changes and page reloads.
 */
export function ensureWorker(): void {
  if (globalThis.__roforgeWorker) return;

  // Tasks that were mid-flight when the server stopped are marked interrupted
  // instead of pretending they resumed.
  const stale = find<Task>(TABLE, (task) => task.status === 'running');
  for (const task of stale) {
    update<Task>(TABLE, task.id, {
      status: 'interrupted',
      updatedAt: now(),
      logs: [...task.logs, { at: now(), message: 'Server restarted while this task was running', level: 'warn' }],
    });
  }

  const timer = setInterval(() => {
    const worker = globalThis.__roforgeWorker;
    if (!worker || worker.busy) return;
    const next = find<Task>(TABLE, (task) => task.status === 'queued')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .at(0);
    if (!next) return;
    worker.busy = true;
    void execute(next).finally(() => {
      const current = globalThis.__roforgeWorker;
      if (current) current.busy = false;
    });
  }, 1200);

  timer.unref?.();
  globalThis.__roforgeWorker = { timer, busy: false };
}
