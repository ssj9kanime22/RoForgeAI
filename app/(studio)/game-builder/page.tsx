'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/app/providers';
import { api } from '@/lib/client';
import type { Project, Task } from '@/lib/types';

const SYSTEMS = [
  'Player data + DataStore saving with retries',
  'Currency and a shop UI',
  'Inventory system',
  'Pet system with equip/follow',
  'Rebirth system with multipliers',
  'NPC enemies with pathfinding',
  'Combat with server-authoritative hit validation',
  'Traits / upgrades',
  'Timed events',
  'Admin commands with permission checks',
  'Mobile-friendly UI scaling',
  'Anti-exploit validation on remotes',
];

export default function GameBuilderPage() {
  const { refreshProjects, setActiveProjectId, activeProject, toast, capabilities } = useApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const [concept, setConcept] = useState('');
  const [genre, setGenre] = useState('Simulator');
  const [template, setTemplate] = useState('simulator');
  const [systems, setSystems] = useState<string[]>(SYSTEMS.slice(0, 4));
  const [mode, setMode] = useState<'plan' | 'build'>('plan');
  const [task, setTask] = useState<Task | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!concept.trim()) {
      toast('Describe the game first', 'error');
      return;
    }
    if (!capabilities.text) {
      toast('Configure an AI provider in Settings first', 'error');
      return;
    }
    setBusy(true);
    try {
      let projectId = activeProject?.id ?? null;
      if (!name.trim() && !projectId) {
        toast('Give the project a name or select an existing project', 'error');
        setBusy(false);
        return;
      }
      if (name.trim()) {
        const created = await api<{ project: Project }>('/api/projects', {
          method: 'POST',
          body: JSON.stringify({ name, description: concept.slice(0, 400), genre, template }),
        });
        projectId = created.project.id;
        setActiveProjectId(projectId);
        await refreshProjects();
      }
      if (!projectId) throw new Error('No project available');

      const prompt = [
        `Build this Roblox game in the existing project: ${name || activeProject?.name}.`,
        `Genre: ${genre}.`,
        `Game concept: ${concept}`,
        systems.length > 0 ? `Required systems:\n- ${systems.join('\n- ')}` : '',
        'Create the real Luau structure: ModuleScripts in ReplicatedStorage, server logic in ServerScriptService, client controllers in StarterPlayerScripts, Remotes with server validation, and UI built from code or UI documents.',
        'Respect Roblox security: never trust the client, validate every remote argument, wrap DataStore calls with pcall and backoff.',
        'Record architecture decisions in project memory when you finish.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const data = await api<{ task: Task }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ projectId, prompt, mode, title: `Game Builder: ${name || activeProject?.name}` }),
      });
      setTask(data.task);
      toast(`${mode === 'plan' ? 'Planning' : 'Building'} started — follow it in the AI panel`, 'success');
      const poll = setInterval(async () => {
        const current = await api<{ task: Task }>(`/api/tasks/${data.task.id}`);
        setTask(current.task);
        if (['completed', 'failed', 'cancelled', 'interrupted'].includes(current.task.status)) {
          clearInterval(poll);
          setBusy(false);
          await refreshProjects();
        }
      }, 2000);
    } catch (error) {
      setBusy(false);
      toast(error instanceof Error ? error.message : 'Could not start the build', 'error');
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
      <section className="panel space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Game Builder</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            Describe the whole game. RoForge creates the project, then the agent writes the actual scripts, modules and
            UI into it. Plan mode returns an architecture and waits for your approval in the AI panel.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label className="label">New project name</label>
            <input className="input py-1.5 text-[12px]" placeholder="UFO Tycoon" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div>
            <label className="label">Genre</label>
            <input className="input py-1.5 text-[12px]" value={genre} onChange={(event) => setGenre(event.target.value)} />
          </div>
        </div>
        <div>
          <label className="label">Game concept</label>
          <textarea
            className="input min-h-[140px] text-[12px]"
            placeholder="Describe the core loop, progression, world, characters, monetisation and what makes it different. Be as detailed as you like — the agent reads all of it."
            value={concept}
            onChange={(event) => setConcept(event.target.value)}
          />
        </div>
        <div>
          <label className="label">Starter structure</label>
          <select className="input py-1.5 text-[12px]" value={template} onChange={(event) => setTemplate(event.target.value)}>
            <option value="simulator">Simulator / tycoon</option>
            <option value="obby">Obstacle course</option>
            <option value="combat">Combat arena</option>
            <option value="empty">Empty</option>
          </select>
        </div>
        <div>
          <label className="label">Required systems</label>
          <div className="grid gap-1 sm:grid-cols-2">
            {SYSTEMS.map((system) => (
              <label key={system} className="flex items-start gap-1.5 rounded-md border border-sky-400/10 bg-slate-950/40 px-2 py-1 text-[10px] text-slate-300">
                <input
                  type="checkbox"
                  className="mt-0.5 accent-sky-500"
                  checked={systems.includes(system)}
                  onChange={(event) =>
                    setSystems((current) => (event.target.checked ? [...current, system] : current.filter((item) => item !== system)))
                  }
                />
                {system}
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-sky-400/15 bg-slate-950/60 p-0.5">
            {(['plan', 'build'] as const).map((value) => (
              <button
                key={value}
                className={`rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase ${mode === value ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
                onClick={() => setMode(value)}
              >
                {value}
              </button>
            ))}
          </div>
          <button className="btn btn-primary" onClick={() => void run()} disabled={busy}>
            {busy ? 'Agent working…' : mode === 'plan' ? 'Plan the game' : 'Build the game'}
          </button>
          {activeProject && <span className="text-[10px] text-slate-500">or extend: {activeProject.name}</span>}
        </div>
      </section>

      <section className="panel space-y-3 p-4">
        <h3 className="text-sm font-semibold text-slate-100">Agent progress</h3>
        {!task && <p className="text-[11px] text-slate-500">Start a build to see live steps, files touched and skills used here.</p>}
        {task && (
          <>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="chip text-[9px] text-sky-300">{task.status}</span>
              <span className="text-slate-400">{task.progress}%</span>
              <button className="ml-auto text-[10px] text-sky-300" onClick={() => router.push('/tasks')}>open task</button>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-sky-400 transition-all" style={{ width: `${task.progress}%` }} />
            </div>
            {task.payload.filesChanged && task.payload.filesChanged.length > 0 && (
              <div className="text-[10px] text-emerald-300">Files changed: {task.payload.filesChanged.length}</div>
            )}
            <div className="max-h-[46vh] space-y-0.5 overflow-auto rounded-lg bg-black/40 p-2 font-mono text-[10px] text-slate-400">
              {task.logs.map((log, index) => (
                <p key={index} className={log.level === 'error' ? 'text-red-300' : log.level === 'tool' ? 'text-sky-300' : log.level === 'warn' ? 'text-amber-300' : ''}>
                  {log.message}
                </p>
              ))}
            </div>
            {task.result && <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-2 text-[11px] text-slate-300">{task.result}</pre>}
            <button className="btn btn-ghost w-full text-[11px]" onClick={() => router.push('/code')}>
              Inspect generated scripts in Code Studio
            </button>
          </>
        )}
      </section>
    </div>
  );
}
