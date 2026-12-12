'use client';

import Link from 'next/link';
import { useApp } from '@/app/providers';
import { formatWhen } from '@/lib/client';

export default function HomePage() {
  const { user, projects, activeProject, tasks, capabilities, bridgeConfigured, githubConnected, settings } = useApp();

  const running = tasks.filter((task) => task.status === 'running' || task.status === 'queued');
  const completed = tasks.filter((task) => task.status === 'completed');
  const files = projects.reduce((sum, project) => sum + project.fileCount, 0);

  return (
    <div className="space-y-4">
      <section className="panel relative overflow-hidden p-5 md:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
        <p className="text-[11px] uppercase tracking-[0.24em] text-sky-300/80">Creator studio</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white md:text-3xl">
          Welcome back{user?.name ? `, ${user.name}` : ''}.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          RoForge runs a real Luau project workspace: the assistant reads your scripts, plans in Plan mode, writes files
          in Build mode, and can drive Roblox Studio through the local bridge. Studios below edit and export actual
          files, not mockups.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/projects" className="btn btn-primary">
            New project
          </Link>
          <Link href="/code" className="btn btn-ghost">
            Open Code Studio
          </Link>
          <Link href="/assistant" className="btn btn-ghost">
            Talk to the AI
          </Link>
          <Link href="/roblox" className="btn btn-ghost">
            Connect Roblox Studio
          </Link>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Projects', value: projects.length, hint: `${files} files stored` },
          { label: 'Running tasks', value: running.length, hint: `${completed.length} completed` },
          { label: 'AI provider', value: capabilities.text ? 'Ready' : 'Not set', hint: capabilities.vision ? 'Vision enabled' : 'No vision model' },
          { label: 'Studio bridge', value: bridgeConfigured ? 'Configured' : 'Offline', hint: settings?.bridgeUrl || 'Local bridge not connected' },
        ].map((stat) => (
          <div key={stat.label} className="panel p-4">
            <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{stat.label}</p>
            <p className="mt-1 text-xl font-semibold text-white">{stat.value}</p>
            <p className="mt-1 truncate text-[11px] text-slate-500">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <section className="panel p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Recent projects</h3>
            <Link href="/projects" className="text-[11px] text-sky-300 hover:underline">
              Manage all
            </Link>
          </div>
          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-400/20 p-6 text-center text-xs text-slate-400">
              No projects yet. Create one and RoForge seeds a real Luau structure (ReplicatedStorage modules, server
              services, UI, DataStore) that you can edit and export.
            </div>
          ) : (
            <ul className="space-y-2">
              {projects.slice(0, 5).map((project) => (
                <li key={project.id} className="flex items-center gap-3 rounded-xl border border-sky-400/10 bg-slate-950/40 p-2.5">
                  <span className="h-8 w-1.5 rounded-full" style={{ background: project.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-100">{project.name}</p>
                    <p className="truncate text-[10px] text-slate-500">
                      {project.genre || 'Roblox experience'} · {project.fileCount} files · {formatWhen(project.updatedAt)}
                    </p>
                  </div>
                  <Link href="/code" className="btn btn-ghost px-2 py-1 text-[11px]">
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-100">System status</h3>
          <ul className="space-y-2 text-[11px]">
            {[
              {
                label: 'AI text model',
                ok: capabilities.text,
                detail: capabilities.text ? 'Configured provider will handle tasks' : 'Add a provider key in Settings',
              },
              {
                label: 'Vision understanding',
                ok: capabilities.vision,
                detail: capabilities.vision ? 'Screenshots are sent to the vision model' : 'Set a vision model to inspect images',
              },
              {
                label: 'Image generation',
                ok: capabilities.image,
                detail: capabilities.image ? 'Thumbnail/Image Studio can generate art' : 'Add an image model (gpt-image-1 compatible)',
              },
              { label: 'GitHub', ok: githubConnected, detail: githubConnected ? settings?.githubRepo || 'Repository linked' : 'Connect a token to push projects' },
              { label: 'Roblox bridge', ok: bridgeConfigured, detail: bridgeConfigured ? settings?.bridgeUrl || 'Local bridge' : 'Run the local bridge to reach Studio' },
            ].map((row) => (
              <li key={row.label} className="flex items-start gap-2 rounded-lg border border-sky-400/10 bg-slate-950/40 px-2.5 py-2">
                <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${row.ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <div>
                  <p className="text-slate-200">{row.label}</p>
                  <p className="text-[10px] leading-relaxed text-slate-500">{row.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="panel p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Latest tasks</h3>
          <Link href="/tasks" className="text-[11px] text-sky-300 hover:underline">
            Task manager
          </Link>
        </div>
        {tasks.length === 0 ? (
          <p className="text-xs text-slate-500">
            No tasks yet. Ask the assistant for something concrete — for example “add a DataStore save loop with
            retries to PlayerData”.
          </p>
        ) : (
          <ul className="divide-y divide-sky-400/10">
            {tasks.slice(0, 6).map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-2 text-[11px]">
                <span className={`chip ${task.status === 'failed' ? 'text-red-300' : task.status === 'completed' ? 'text-emerald-300' : 'text-sky-300'}`}>
                  {task.status}
                </span>
                <span className="min-w-0 flex-1 truncate text-slate-300">{task.title}</span>
                <span className="text-slate-600">{formatWhen(task.updatedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {activeProject && (
        <section className="panel p-4">
          <h3 className="text-sm font-semibold text-slate-100">Active project: {activeProject.name}</h3>
          <p className="mt-1 text-xs text-slate-400">{activeProject.description || 'No description yet.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/code" className="btn btn-ghost text-[11px]">Scripts</Link>
            <Link href="/ui-studio" className="btn btn-ghost text-[11px]">UI Studio</Link>
            <Link href="/model-studio" className="btn btn-ghost text-[11px]">3D Studio</Link>
            <Link href="/assets" className="btn btn-ghost text-[11px]">Assets</Link>
            <Link href="/projects" className="btn btn-ghost text-[11px]">Memory & export</Link>
          </div>
        </section>
      )}
    </div>
  );
}
