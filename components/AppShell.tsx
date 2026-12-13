'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp } from '@/app/providers';
import { api } from '@/lib/client';
import AiPanel from './AiPanel';

const NAV: { href: string; label: string; icon: string; group: string }[] = [
  { href: '/', label: 'Home', group: 'Studio', icon: 'M3 11.2 12 4l9 7.2V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { href: '/assistant', label: 'AI Assistant', group: 'Studio', icon: 'M12 3a7 7 0 0 0-7 7v3l-2 4h6l1 4 2-4h1a6 6 0 0 0 6-6V9a6 6 0 0 0-6-6z' },
  { href: '/projects', label: 'Projects', group: 'Studio', icon: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  { href: '/game-builder', label: 'Game Builder', group: 'Build', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
  { href: '/code', label: 'Code Studio', group: 'Build', icon: 'M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16' },
  { href: '/ui-studio', label: 'UI Studio', group: 'Build', icon: 'M3 4h18v16H3zM3 9h18M8 9v11' },
  { href: '/model-studio', label: '3D Model Studio', group: 'Create', icon: 'M12 3 3 8v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8' },
  { href: '/animation', label: 'Animation Studio', group: 'Create', icon: 'M5 4v16M5 8h6a4 4 0 0 1 0 8H5M15 6l4 2-4 2' },
  { href: '/sound', label: 'Sound Studio', group: 'Create', icon: 'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4' },
  { href: '/thumbnail', label: 'Thumbnail Studio', group: 'Create', icon: 'M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6' },
  { href: '/image', label: 'Image Studio', group: 'Create', icon: 'M4 4h16v16H4zM4 14l4-4 4 4 3-3 5 5' },
  { href: '/assets', label: 'Asset Library', group: 'Library', icon: 'M4 7h6l2 2h8v10H4zM12 12v5M9.5 14.5h5' },
  { href: '/roblox', label: 'Roblox Studio', group: 'Library', icon: 'M4 4h16v16H4zM9 9h6v6H9z' },
  { href: '/skills', label: 'AI Skills', group: 'Library', icon: 'M12 3l2.4 5.4 5.6.7-4 3.9 1 5.5-5-2.8-5 2.8 1-5.5-4-3.9 5.6-.7z' },
  { href: '/tasks', label: 'Task Manager', group: 'Library', icon: 'M4 6h16M4 12h16M4 18h10M2 6h.01M2 12h.01M2 18h.01' },
  { href: '/settings', label: 'Settings', group: 'System', icon: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 12l-1.5-1 1-3 1.8.3 1-1-.3-1.8 3-1L11 6h2l1-1.5 3 1-.3 1.8 1 1 1.8-.3 1 3L19 12l1.5 1-1 3-1.8-.3-1 1 .3 1.8-3 1L13 18h-2l-1 1.5-3-1 .3-1.8-1-1-1.8.3-1-3z' },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, projects, activeProject, setActiveProjectId, bridgeConfigured, aiOpen, setAiOpen, aiWidth, setAiWidth, settings, toast, logout } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNav, setMobileNav] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (settings) {
      setAiOpen(settings.aiPanelOpen);
      setAiWidth(settings.aiPanelWidth || 400);
    }
    // Only hydrate panel prefs once per loaded settings revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.updatedAt]);

  useEffect(() => {
    if (!dragging) return;
    function move(event: MouseEvent) {
      const width = Math.min(720, Math.max(320, window.innerWidth - event.clientX));
      setAiWidth(width);
    }
    function up() {
      setDragging(false);
    }
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
  }, [dragging, setAiWidth]);

  function persistPanel(nextOpen = aiOpen, nextWidth = aiWidth) {
    void api('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify({ aiPanelOpen: nextOpen, aiPanelWidth: nextWidth }),
    }).catch(() => undefined);
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        <div className="panel px-6 py-4">Loading RoForge…</div>
      </div>
    );
  }

  const current = NAV.find((item) => (item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)));

  return (
    <div className="flex h-screen overflow-hidden">
      <aside
        className={`z-40 flex h-full w-[248px] shrink-0 flex-col border-r border-sky-400/10 bg-[#060d20]/95 backdrop-blur-xl transition-transform lg:translate-x-0 ${
          mobileNav ? 'fixed translate-x-0' : 'fixed -translate-x-full lg:static'
        }`}
      >
        <div className="flex items-center gap-2.5 px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-700 font-black text-white shadow-lg shadow-blue-900/50">
            R
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">RoForge</p>
            <p className="truncate text-[10px] uppercase tracking-[0.2em] text-sky-300/70">Creator Studio</p>
          </div>
          <button className="ml-auto text-slate-400 lg:hidden" onClick={() => setMobileNav(false)} aria-label="Close navigation">
            ✕
          </button>
        </div>

        <div className="px-3">
          <label className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">Active project</label>
          <select
            className="w-full rounded-lg border border-sky-400/15 bg-slate-950/70 px-2 py-1.5 text-xs text-slate-200"
            value={activeProject?.id ?? ''}
            onChange={(event) => setActiveProjectId(event.target.value || null)}
          >
            <option value="">No project selected</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>

        <nav className="mt-3 flex-1 overflow-y-auto px-2 pb-3">
          {['Studio', 'Build', 'Create', 'Library', 'System'].map((group) => (
            <div key={group} className="mb-3">
              <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">{group}</p>
              <div className="space-y-0.5">
                {NAV.filter((item) => item.group === group).map((item) => {
                  const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onClick={() => setMobileNav(false)}
                      className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${
                        active
                          ? 'bg-gradient-to-r from-blue-600/40 to-sky-500/10 text-white shadow-[inset_0_0_0_1px_rgba(96,165,250,0.35)]'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                        <path d={item.icon} />
                      </svg>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-sky-400/10 p-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600/30 text-xs font-semibold text-sky-200">
              {(user.name || user.email).slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-slate-200">{user.name || user.email}</p>
              <p className="truncate text-[10px] text-slate-500">{user.email}</p>
            </div>
            <button
              onClick={() => void logout().then(() => router.replace('/login'))}
              className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-red-300"
              title="Sign out"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M15 12H3m0 0 4-4m-4 4 4 4M11 4h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {mobileNav && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMobileNav(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-sky-400/10 bg-[#070f24]/80 px-3 backdrop-blur-xl md:px-5">
          <button className="rounded-lg border border-sky-400/15 p-1.5 text-slate-300 lg:hidden" onClick={() => setMobileNav(true)} aria-label="Open navigation">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-100">{current?.label ?? 'RoForge'}</h1>
            <p className="hidden truncate text-[10px] text-slate-500 sm:block">
              {activeProject ? `${activeProject.name} · ${activeProject.fileCount} files` : 'Select or create a project to unlock AI file tools'}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className={`chip hidden md:inline-flex ${bridgeConfigured ? 'text-emerald-300' : 'text-slate-400'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${bridgeConfigured ? 'bg-emerald-400' : 'bg-slate-500'}`} />
              {bridgeConfigured ? 'Bridge configured' : 'No bridge'}
            </span>
            <button
              className={`btn ${aiOpen ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => {
                const next = !aiOpen;
                setAiOpen(next);
                persistPanel(next, aiWidth);
              }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M21 12a8 8 0 1 1-3.2-6.4M21 4v5h-5" />
              </svg>
              AI
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <main className="min-w-0 flex-1 overflow-y-auto p-3 md:p-5">{children}</main>
          {aiOpen && (
            <>
              <div
                onMouseDown={() => setDragging(true)}
                onDoubleClick={() => {
                  setAiWidth(400);
                  persistPanel(true, 400);
                }}
                className={`hidden w-1.5 shrink-0 cursor-col-resize bg-sky-400/10 hover:bg-sky-400/40 lg:block ${dragging ? 'bg-sky-400/50' : ''}`}
                title="Drag to resize, double click to reset"
              />
              <div className="hidden min-h-0 shrink-0 lg:flex" style={{ width: aiWidth }}>
                <AiPanel compact />
              </div>
            </>
          )}
        </div>
      </div>

      <button
        onClick={() => {
          setAiOpen(true);
          toast('AI panel opened');
        }}
        className="fixed bottom-5 right-5 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-900/60 lg:hidden"
        aria-label="Open AI assistant"
      >
        AI
      </button>
      <div className={`fixed inset-0 z-50 bg-black/50 lg:hidden ${aiOpen ? 'block' : 'hidden'}`} onClick={() => setAiOpen(false)} />
      <div className={`fixed inset-y-0 right-0 z-50 w-full max-w-[420px] lg:hidden ${aiOpen ? 'block' : 'hidden'}`}>
        <AiPanel compact />
      </div>
    </div>
  );
}
