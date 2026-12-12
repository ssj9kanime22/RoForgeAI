'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, formatWhen, readFileAsDataUrl } from '@/lib/client';
import type { Chat, ChatImage, ChatMessage, Task } from '@/lib/types';

const TERMINAL = ['completed', 'failed', 'cancelled', 'interrupted'];

export default function AiPanel({ compact = false }: { compact?: boolean }) {
  const { activeProject, settings, capabilities, tasks, refreshTasks, refreshProjects, toast, aiWidth } = useApp();
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mode, setMode] = useState<'plan' | 'build'>('build');
  const [input, setInput] = useState('');
  const [images, setImages] = useState<ChatImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState<Task | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadChats = useCallback(async () => {
    if (!activeProject) {
      setChats([]);
      setChatId(null);
      setMessages([]);
      return;
    }
    const data = await api<{ chats: Chat[] }>(`/api/projects/${activeProject.id}/chats`);
    setChats(data.chats);
    setChatId((current) => current && data.chats.some((chat) => chat.id === current) ? current : data.chats[0]?.id ?? null);
  }, [activeProject]);

  useEffect(() => {
    void loadChats().catch((error) => toast(error.message, 'error'));
  }, [loadChats, toast]);

  useEffect(() => {
    if (!chatId) {
      setMessages([]);
      return;
    }
    void api<{ messages: ChatMessage[]; chat: Chat }>(`/api/chats/${chatId}`)
      .then((data) => {
        setMessages(data.messages);
        setMode(data.chat.mode);
      })
      .catch((error) => toast(error.message, 'error'));
  }, [chatId, toast]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, task?.logs.length, busy]);

  // Follow the task that this panel started until it reaches a terminal state.
  useEffect(() => {
    if (!task || TERMINAL.includes(task.status)) return;
    const timer = setInterval(async () => {
      try {
        const data = await api<{ task: Task }>(`/api/tasks/${task.id}`);
        setTask(data.task);
        if (TERMINAL.includes(data.task.status)) {
          setBusy(false);
          await refreshTasks();
          await refreshProjects();
          if (chatId) {
            const chat = await api<{ messages: ChatMessage[] }>(`/api/chats/${chatId}`);
            setMessages(chat.messages);
          }
          if (data.task.status === 'failed') toast(data.task.error ?? 'Task failed', 'error');
          else toast(`Task ${data.task.status}`, data.task.status === 'completed' ? 'success' : 'info');
        }
      } catch {
        setBusy(false);
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [task, chatId, refreshProjects, refreshTasks, toast]);

  async function ensureChat(title: string, nextMode: 'plan' | 'build'): Promise<string> {
    if (chatId) return chatId;
    if (!activeProject) throw new Error('Select a project first');
    const created = await api<{ chat: Chat }>(`/api/projects/${activeProject.id}/chats`, {
      method: 'POST',
      body: JSON.stringify({ title: title.slice(0, 70) || 'New conversation', mode: nextMode }),
    });
    setChats((current) => [created.chat, ...current]);
    setChatId(created.chat.id);
    return created.chat.id;
  }

  async function send(content?: string, nextMode: 'plan' | 'build' = mode) {
    const text = (content ?? input).trim();
    if (!text && images.length === 0) return;
    if (!activeProject) {
      toast('Create a project first — the AI edits real project files', 'error');
      return;
    }
    if (!capabilities.text) {
      toast('Configure an AI provider in Settings before running tasks', 'error');
      return;
    }
    setBusy(true);
    setShowLogs(true);
    try {
      const id = await ensureChat(text, nextMode);
      const data = await api<{ message: ChatMessage; task: Task }>(`/api/chats/${id}`, {
        method: 'POST',
        body: JSON.stringify({ content: text, mode: nextMode, images }),
      });
      setMessages((current) => [...current, data.message]);
      setTask(data.task);
      setInput('');
      setImages([]);
      setMode(nextMode);
      await refreshTasks();
    } catch (error) {
      setBusy(false);
      toast(error instanceof Error ? error.message : 'Could not start task', 'error');
    }
  }

  async function attach(files: FileList | null) {
    if (!files || files.length === 0) return;
    const max = settings?.maxImages ?? 50;
    const maxBytes = (settings?.maxFileSizeMb ?? 8) * 1024 * 1024;
    const next: ChatImage[] = [];
    for (const file of Array.from(files)) {
      if (images.length + next.length >= max) {
        toast(`Limit is ${max} images per task`, 'error');
        break;
      }
      if (file.size > maxBytes) {
        toast(`${file.name} exceeds ${settings?.maxFileSizeMb ?? 8}MB`, 'error');
        continue;
      }
      if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
        toast(`${file.name}: only PNG, JPG and WEBP are understood`, 'error');
        continue;
      }
      const dataUrl = await readFileAsDataUrl(file);
      next.push({ name: file.name, mime: file.type, data: dataUrl.split(',')[1] ?? '' });
    }
    setImages((current) => [...current, ...next]);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function approvePlan() {
    const plan = [...messages].reverse().find((message) => message.role === 'assistant' && message.taskId);
    await send(
      `Approved. Execute the plan you just produced${plan ? ` for this request:\n\n${plan.content.slice(0, 2500)}` : ''}`,
      'build',
    );
  }

  const running = task && !TERMINAL.includes(task.status);
  const planReady = !running && messages.some((message) => message.role === 'assistant') && mode === 'plan';

  return (
    <section
      className="flex h-full min-h-0 w-full flex-col border-l border-sky-400/10 bg-[#070f24]/85 backdrop-blur-xl"
      style={compact && aiWidth ? { maxWidth: '100%' } : undefined}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-sky-400/10 px-3 py-2">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-200">RoForge AI</p>
        <select
          className="ml-auto max-w-[140px] rounded-md border border-sky-400/15 bg-slate-950/60 px-1.5 py-1 text-[11px] text-slate-300"
          value={chatId ?? ''}
          onChange={(event) => setChatId(event.target.value || null)}
        >
          {chats.length === 0 && <option value="">New conversation</option>}
          {chats.map((chat) => (
            <option key={chat.id} value={chat.id}>
              {chat.title.slice(0, 28)}
            </option>
          ))}
        </select>
        <button
          className="rounded-md border border-sky-400/15 px-1.5 py-1 text-[11px] text-slate-300 hover:bg-white/5"
          title="New conversation"
          onClick={() => {
            setChatId(null);
            setMessages([]);
            setTask(null);
          }}
        >
          +
        </button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {!activeProject && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-950/30 p-3 text-xs text-amber-100">
            Select or create a project so the assistant can read and edit real files.
            <Link href="/projects" className="mt-2 block font-semibold text-amber-200 underline">
              Go to Projects
            </Link>
          </div>
        )}
        {!capabilities.text && (
          <div className="rounded-xl border border-sky-400/25 bg-sky-950/30 p-3 text-xs text-sky-100">
            No AI provider is configured. Add an API key in Settings → AI Providers. The studios and local editor keep
            working without AI.
            <Link href="/settings" className="mt-2 block font-semibold text-sky-200 underline">
              Configure provider
            </Link>
          </div>
        )}
        {messages.length === 0 && activeProject && (
          <div className="space-y-2 text-xs text-slate-400">
            <p className="text-slate-300">Ask for real work on {activeProject.name}:</p>
            {[
              'Create a folder UFOSystem in ReplicatedStorage with a ModuleScript for spawn logic',
              'Debug why my DataStore save loop throttles and fix the actual cause',
              'Build a shop UI with grid layout and a purchase remote',
            ].map((example) => (
              <button
                key={example}
                className="block w-full rounded-lg border border-sky-400/15 bg-slate-950/40 px-2.5 py-2 text-left text-[11px] hover:border-sky-400/40 hover:bg-slate-900/60"
                onClick={() => void send(example)}
              >
                {example}
              </button>
            ))}
          </div>
        )}

        {messages.map((message) => (
          <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div
              className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3 py-2 text-[12px] leading-relaxed ${
                message.role === 'user'
                  ? 'bg-blue-600/80 text-white'
                  : message.role === 'system'
                    ? 'border border-amber-400/30 bg-amber-950/30 text-amber-100'
                    : 'border border-sky-400/15 bg-slate-950/60 text-slate-200'
              }`}
            >
              {message.images && message.images.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {message.images.map((image, index) => (
                    <img
                      key={`${message.id}-${index}`}
                      src={`data:${image.mime};base64,${image.data}`}
                      alt={image.name}
                      className="h-14 w-14 rounded-md object-cover ring-1 ring-sky-400/30"
                    />
                  ))}
                </div>
              )}
              {message.content}
              <p className="mt-1 text-[9px] uppercase tracking-wide text-slate-500">{formatWhen(message.createdAt)}</p>
            </div>
          </div>
        ))}

        {task && (
          <div className="rounded-xl border border-sky-400/20 bg-slate-950/60 p-2.5">
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  task.status === 'failed'
                    ? 'bg-red-400'
                    : task.status === 'completed'
                      ? 'bg-emerald-400'
                      : running
                        ? 'animate-pulse bg-sky-400'
                        : 'bg-slate-500'
                }`}
              />
              <span className="font-semibold uppercase tracking-wide">{task.status}</span>
              <span className="text-slate-500">{task.progress}%</span>
              {running && (
                <button className="ml-auto text-red-300 hover:underline" onClick={() => void api(`/api/tasks/${task.id}`, { method: 'POST', body: JSON.stringify({ action: 'cancel' }) }).then(refreshTasks)}>
                  Cancel
                </button>
              )}
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-600 transition-all" style={{ width: `${task.progress}%` }} />
            </div>
            {task.error && <p className="mt-2 text-[11px] text-red-300">{task.error}</p>}
            <button className="mt-2 text-[10px] uppercase tracking-wide text-sky-300" onClick={() => setShowLogs((value) => !value)}>
              {showLogs ? 'Hide log' : 'Show log'} ({task.logs.length})
            </button>
            {showLogs && (
              <div className="mt-1 max-h-40 space-y-0.5 overflow-y-auto rounded-lg bg-black/40 p-2 font-mono text-[10px] leading-snug text-slate-400">
                {task.logs.slice(-40).map((log, index) => (
                  <p key={index} className={log.level === 'error' ? 'text-red-300' : log.level === 'tool' ? 'text-sky-300' : log.level === 'warn' ? 'text-amber-300' : ''}>
                    {log.message}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {planReady && (
          <button className="btn btn-primary w-full" onClick={() => void approvePlan()} disabled={busy}>
            Approve plan → Build mode
          </button>
        )}
      </div>

      <div className="shrink-0 border-t border-sky-400/10 p-2.5">
        <div className="mb-2 flex items-center gap-1 rounded-lg border border-sky-400/15 bg-slate-950/60 p-0.5">
          {(['plan', 'build'] as const).map((value) => (
            <button
              key={value}
              className={`flex-1 rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                mode === value ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
              onClick={() => setMode(value)}
            >
              {value === 'plan' ? 'Plan' : 'Build'}
            </button>
          ))}
          <button className="rounded-md px-2 py-1 text-[10px] text-slate-400 hover:text-slate-200" onClick={() => setShowLogs((value) => !value)}>
            {tasks.filter((item) => item.status === 'running').length} running
          </button>
        </div>

        {images.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {images.map((image, index) => (
              <div key={`${image.name}-${index}`} className="relative">
                <img src={`data:${image.mime};base64,${image.data}`} alt={image.name} className="h-11 w-11 rounded object-cover ring-1 ring-sky-400/40" />
                <button
                  className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1 text-[9px] text-white"
                  onClick={() => setImages((current) => current.filter((_, i) => i !== index))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(event) => void attach(event.target.files)} />
          <button
            className="btn btn-ghost px-2 py-2"
            onClick={() => fileRef.current?.click()}
            title={capabilities.vision ? 'Attach screenshots for vision analysis' : 'Attach images (needs a vision model)'}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          <textarea
            className="input max-h-32 min-h-[38px] flex-1 resize-none py-2 text-[12px]"
            placeholder={mode === 'plan' ? 'Describe the work — I will inspect and plan first' : 'Describe the work — I will change the files'}
            value={input}
            rows={1}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <button className="btn btn-primary px-2.5 py-2" disabled={busy} onClick={() => void send()}>
            {busy ? '…' : '↑'}
          </button>
        </div>
        <p className="mt-1.5 text-[9px] leading-relaxed text-slate-500">
          {capabilities.vision ? 'Vision model ready' : 'Vision model not configured'} · {settings?.maxImages ?? 50} images max ·
          key stored server-side
        </p>
      </div>
    </section>
  );
}
