'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/app/providers';
import { api, download, downloadBlob, formatWhen } from '@/lib/client';
import type { MemoryEntry, Project } from '@/lib/types';

const TEMPLATES = [
  { id: 'simulator', label: 'Simulator / tycoon', hint: 'Currency, rebirth, pets, shop, DataStore' },
  { id: 'obby', label: 'Obstacle course', hint: 'Checkpoints, timer, leaderboard' },
  { id: 'combat', label: 'Combat arena', hint: 'Abilities, health, rounds' },
  { id: 'empty', label: 'Empty project', hint: 'Just the standard service folders' },
];

export default function ProjectsPage() {
  const { projects, refreshProjects, setActiveProjectId, activeProject, toast, tasks } = useApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Simulator');
  const [template, setTemplate] = useState('simulator');
  const [color, setColor] = useState('#3b82f6');
  const [busy, setBusy] = useState(false);
  const [memory, setMemory] = useState<MemoryEntry[]>([]);
  const [note, setNote] = useState('');
  const [memoryKind, setMemoryKind] = useState<MemoryEntry['kind']>('note');

  async function loadMemory(projectId: string) {
    const data = await api<{ memory: MemoryEntry[] }>(`/api/projects/${projectId}/memory`);
    setMemory(data.memory);
  }

  useEffect(() => {
    if (activeProject) void loadMemory(activeProject.id).catch(() => undefined);
  }, [activeProject]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api<{ project: Project }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name, description, genre, template, color }),
      });
      await refreshProjects();
      setActiveProjectId(data.project.id);
      setName('');
      setDescription('');
      toast(`Project “${data.project.name}” created with ${template} starter files`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not create project', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function importZip(file: File | null) {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const data = await api<{ project: Project }>('/api/projects/import', { method: 'POST', body: form });
      await refreshProjects();
      setActiveProjectId(data.project.id);
      toast(`Imported ${data.project.name}`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Import failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function pushGithub(projectId: string) {
    try {
      const data = await api<{ commit: string; repo: string }>('/api/github', {
        method: 'POST',
        body: JSON.stringify({ action: 'push-project', projectId }),
      });
      toast(`Pushed to ${data.repo} (${data.commit.slice(0, 7)})`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'GitHub push failed', 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr]">
        <form onSubmit={create} className="panel space-y-3 p-4">
          <h2 className="text-sm font-semibold text-slate-100">Create a project</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pname">Name</label>
              <input id="pname" className="input" required value={name} onChange={(event) => setName(event.target.value)} placeholder="UFO Tycoon" />
            </div>
            <div>
              <label className="label" htmlFor="pgenre">Genre</label>
              <input id="pgenre" className="input" value={genre} onChange={(event) => setGenre(event.target.value)} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="pdesc">Description</label>
            <textarea id="pdesc" className="input min-h-[64px]" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What the game is, core loop, target platform" />
          </div>
          <div>
            <label className="label">Starter structure</label>
            <div className="grid gap-2 sm:grid-cols-2">
              {TEMPLATES.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setTemplate(item.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left text-[11px] ${
                    template === item.id ? 'border-sky-400/60 bg-blue-600/20 text-white' : 'border-sky-400/15 bg-slate-950/40 text-slate-400'
                  }`}
                >
                  <span className="block font-semibold">{item.label}</span>
                  <span className="text-[10px] text-slate-500">{item.hint}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <label className="label mb-0" htmlFor="pcolor">Accent</label>
            <input id="pcolor" type="color" value={color} onChange={(event) => setColor(event.target.value)} className="h-8 w-12 rounded border border-sky-400/20 bg-transparent" />
            <button className="btn btn-primary ml-auto" disabled={busy || !name.trim()}>
              Create project
            </button>
          </div>
        </form>

        <div className="space-y-3">
          <div className="panel p-4">
            <h2 className="text-sm font-semibold text-slate-100">Move projects between machines</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              A <code className="text-sky-300">.roforge.zip</code> contains every script, UI document and model
              document plus project memory. The desktop app reads the same archive, so work moves between the website
              and a local install without a conversion step.
            </p>
            <label className="btn btn-ghost mt-3 w-full cursor-pointer justify-center text-[11px]">
              Import .roforge.zip
              <input type="file" accept=".zip" className="hidden" onChange={(event) => void importZip(event.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div className="panel p-4">
            <h2 className="text-sm font-semibold text-slate-100">Storage</h2>
            <p className="mt-1 text-[11px] text-slate-400">
              {projects.length} projects · {projects.reduce((sum, project) => sum + project.fileCount, 0)} project files ·{' '}
              {tasks.length} tasks in history. Server data lives under <code className="text-sky-300">ROFORGE_DATA_DIR</code>;
              download a full backup from Settings.
            </p>
          </div>
        </div>
      </div>

      <section className="panel p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-100">Your projects</h2>
        {projects.length === 0 ? (
          <p className="text-xs text-slate-500">No projects yet.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <li key={project.id} className={`rounded-xl border p-3 ${activeProject?.id === project.id ? 'border-sky-400/50 bg-blue-600/10' : 'border-sky-400/10 bg-slate-950/40'}`}>
                <div className="flex items-start gap-2">
                  <span className="mt-1 h-2 w-2 rounded-full" style={{ background: project.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-100">{project.name}</p>
                    <p className="truncate text-[10px] text-slate-500">{project.genre} · {project.fileCount} files</p>
                    <p className="text-[10px] text-slate-600">Updated {formatWhen(project.updatedAt)}</p>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-[11px] text-slate-400">{project.description || 'No description.'}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <button
                    className="btn btn-ghost px-2 py-1 text-[10px]"
                    onClick={() => {
                      setActiveProjectId(project.id);
                      router.push('/code');
                    }}
                  >
                    Open
                  </button>
                  <button className="btn btn-ghost px-2 py-1 text-[10px]" onClick={() => { setActiveProjectId(project.id); void loadMemory(project.id); }}>
                    Memory
                  </button>
                  <button
                    className="btn btn-ghost px-2 py-1 text-[10px]"
                    onClick={async () => {
                      try {
                        const response = await fetch(`/api/projects/${project.id}/export`);
                        if (!response.ok) throw new Error(`Export failed (${response.status})`);
                        downloadBlob(`${project.name.replace(/\s+/g, '-').toLowerCase()}.roforge.zip`, await response.blob());
                      } catch (error) {
                        toast(error instanceof Error ? error.message : 'Export failed', 'error');
                      }
                    }}
                  >
                    Export zip
                  </button>
                  <button className="btn btn-ghost px-2 py-1 text-[10px]" onClick={() => void pushGithub(project.id)}>
                    Push GitHub
                  </button>
                  <button
                    className="btn btn-ghost px-2 py-1 text-[10px] text-red-300"
                    onClick={async () => {
                      if (!window.confirm(`Delete “${project.name}” and all of its files? This cannot be undone.`)) return;
                      await api(`/api/projects/${project.id}`, { method: 'DELETE' });
                      await refreshProjects();
                      toast('Project deleted');
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {activeProject && (
        <section className="panel p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">Project memory — {activeProject.name}</h2>
            <span className="chip text-[10px] text-slate-400">Kept per project, never shared across games</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <select className="input w-auto py-1.5 text-[11px]" value={memoryKind} onChange={(event) => setMemoryKind(event.target.value as MemoryEntry['kind'])}>
              {['architecture', 'decision', 'bug', 'task', 'preference', 'reference', 'note'].map((kind) => (
                <option key={kind} value={kind}>{kind}</option>
              ))}
            </select>
            <input className="input min-w-[220px] flex-1 py-1.5 text-[11px]" placeholder="Add a fact the AI must remember" value={note} onChange={(event) => setNote(event.target.value)} />
            <button
              className="btn btn-primary py-1.5 text-[11px]"
              disabled={!note.trim()}
              onClick={async () => {
                await api(`/api/projects/${activeProject.id}/memory`, { method: 'POST', body: JSON.stringify({ kind: memoryKind, content: note }) });
                setNote('');
                await loadMemory(activeProject.id);
                toast('Memory saved', 'success');
              }}
            >
              Remember
            </button>
          </div>
          <ul className="mt-3 space-y-1.5">
            {memory.length === 0 && <li className="text-xs text-slate-500">No memory entries yet. The AI also writes decisions here as it works.</li>}
            {memory.map((entry) => (
              <li key={entry.id} className="flex items-start gap-2 rounded-lg border border-sky-400/10 bg-slate-950/40 px-2.5 py-2 text-[11px]">
                <span className="chip shrink-0 text-[9px] text-sky-300">{entry.kind}</span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap text-slate-300">{entry.content}</span>
                <button
                  className="text-[10px] text-slate-500 hover:text-sky-300"
                  onClick={async () => {
                    const next = window.prompt('Edit memory', entry.content);
                    if (next === null) return;
                    await api(`/api/projects/${activeProject.id}/memory/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ content: next }) });
                    await loadMemory(activeProject.id);
                  }}
                >
                  edit
                </button>
                <button
                  className="text-[10px] text-slate-500 hover:text-red-300"
                  onClick={async () => {
                    await api(`/api/projects/${activeProject.id}/memory/${entry.id}`, { method: 'DELETE' });
                    await loadMemory(activeProject.id);
                  }}
                >
                  delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
