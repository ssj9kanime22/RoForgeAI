'use client';

import { useState } from 'react';
import { useApp } from '@/app/providers';
import { api, formatWhen } from '@/lib/client';

const FILTERS = ['all', 'running', 'queued', 'completed', 'failed', 'cancelled'] as const;

export default function TasksPage() {
  const { tasks, refreshTasks, refreshProjects, projects, toast } = useApp();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const visible = tasks.filter((task) => {
    if (filter === 'all') return true;
    if (filter === 'running') return task.status === 'running' || task.status === 'queued';
    return task.status === filter;
  });

  return (
    <div className="space-y-3">
      <div className="panel flex flex-wrap items-center gap-2 p-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Task manager</h2>
          <p className="text-[11px] text-slate-500">
            Tasks run on the RoForge server worker and survive tab changes or refreshes. A task interrupted by a server
            restart is marked <span className="text-amber-300">interrupted</span> and can be retried.
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-1">
          {FILTERS.map((value) => (
            <button
              key={value}
              className={`rounded-md px-2 py-1 text-[10px] uppercase tracking-wide ${
                filter === value ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/5'
              }`}
              onClick={() => setFilter(value)}
            >
              {value} ({value === 'all' ? tasks.length : tasks.filter((task) => (value === 'running' ? task.status === 'running' || task.status === 'queued' : task.status === value)).length})
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 && <div className="panel p-6 text-xs text-slate-500">No tasks in this view.</div>}

      <ul className="space-y-2">
        {visible.map((task) => {
          const project = projects.find((item) => item.id === task.projectId);
          const open = openId === task.id;
          return (
            <li key={task.id} className="panel p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`chip text-[9px] ${
                    task.status === 'failed'
                      ? 'text-red-300'
                      : task.status === 'completed'
                        ? 'text-emerald-300'
                        : task.status === 'interrupted'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                  }`}
                >
                  {task.status}
                </span>
                <span className="chip text-[9px] text-slate-400">{task.payload.mode ?? task.type}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-slate-200">{task.title}</span>
                <span className="text-[10px] text-slate-500">{project?.name ?? 'project removed'} · {formatWhen(task.updatedAt)}</span>
                <button className="text-[10px] text-sky-300 hover:underline" onClick={() => setOpenId(open ? null : task.id)}>
                  {open ? 'hide' : 'details'}
                </button>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full ${task.status === 'failed' ? 'bg-red-500' : task.status === 'completed' ? 'bg-emerald-500' : 'bg-sky-400'}`}
                  style={{ width: `${task.progress}%` }}
                />
              </div>
              {task.error && <p className="mt-1.5 text-[11px] text-red-300">{task.error}</p>}
              {open && (
                <div className="mt-2 space-y-2">
                  {task.payload.prompt && (
                    <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-[10px] text-slate-400">{task.payload.prompt}</pre>
                  )}
                  {task.payload.filesChanged && task.payload.filesChanged.length > 0 && (
                    <p className="text-[10px] text-emerald-300">Changed: {task.payload.filesChanged.join(', ')}</p>
                  )}
                  {task.payload.skillsUsed && task.payload.skillsUsed.length > 0 && (
                    <p className="text-[10px] text-violet-300">Skills loaded: {task.payload.skillsUsed.join(', ')}</p>
                  )}
                  {task.result && <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-[11px] text-slate-300">{task.result}</pre>}
                  <div className="max-h-48 space-y-0.5 overflow-auto rounded-lg bg-black/40 p-2 font-mono text-[10px] text-slate-500">
                    {task.logs.map((log, index) => (
                      <p key={index} className={log.level === 'error' ? 'text-red-300' : log.level === 'tool' ? 'text-sky-300' : log.level === 'warn' ? 'text-amber-300' : ''}>
                        [{new Date(log.at).toLocaleTimeString()}] {log.message}
                      </p>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(task.status === 'running' || task.status === 'queued') && (
                      <button
                        className="btn btn-ghost py-1 text-[10px] text-red-300"
                        onClick={async () => {
                          await api(`/api/tasks/${task.id}`, { method: 'POST', body: JSON.stringify({ action: 'cancel' }) });
                          await refreshTasks();
                          toast('Cancel requested');
                        }}
                      >
                        Cancel
                      </button>
                    )}
                    {(task.status === 'failed' || task.status === 'cancelled' || task.status === 'interrupted' || task.status === 'completed') && (
                      <button
                        className="btn btn-ghost py-1 text-[10px]"
                        onClick={async () => {
                          await api(`/api/tasks/${task.id}`, { method: 'POST', body: JSON.stringify({ action: 'retry' }) });
                          await refreshTasks();
                          toast('Task queued again', 'success');
                        }}
                      >
                        Retry
                      </button>
                    )}
                    <button
                      className="btn btn-ghost py-1 text-[10px] text-slate-400"
                      onClick={async () => {
                        await api(`/api/tasks/${task.id}`, { method: 'DELETE' });
                        await refreshTasks();
                        await refreshProjects();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
