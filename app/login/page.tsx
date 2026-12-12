'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useApp } from '../providers';
import { api } from '@/lib/client';

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, refreshProjects, refreshSettings, refreshTasks, toast } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) {
    router.replace('/');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/api/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify({ email, password, name }),
      });
      await Promise.all([refreshProjects(), refreshSettings(), refreshTasks()]);
      toast(`Signed in as ${email}`, 'success');
      router.replace('/');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center p-6">
      <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="panel hidden flex-col justify-between p-8 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-700 text-lg font-black text-white shadow-lg shadow-blue-900/60">
                R
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight">RoForge</h1>
                <p className="text-xs uppercase tracking-[0.22em] text-sky-300/80">Roblox Creator Studio</p>
              </div>
            </div>
            <p className="mt-8 max-w-md text-sm leading-relaxed text-slate-300">
              Build games, Luau scripts, UI, 3D assets, animations, sounds and thumbnails with an AI developer that
              reads your whole project — then push the result straight into Roblox Studio through the local bridge.
            </p>
          </div>
          <ul className="mt-10 space-y-3 text-xs text-slate-300">
            {[
              'Plan mode inspects your project before it touches a file',
              'Build mode writes real scripts, modules and UI into the project',
              'Bring your own provider: OpenAI-compatible, Anthropic or local Ollama',
              'Export a portable .roforge.zip, push to GitHub, or run the desktop app offline',
            ].map((line) => (
              <li key={line} className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                {line}
              </li>
            ))}
          </ul>
          <p className="mt-8 text-[11px] leading-relaxed text-slate-500">
            Your account, projects and files are stored on this RoForge server. AI calls use the provider key you
            configure and are billed by that provider.
          </p>
        </div>

        <div className="panel-solid p-7">
          <div className="mb-6 flex gap-2 rounded-xl border border-sky-400/15 bg-slate-950/50 p-1">
            {(['login', 'register'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setMode(value);
                  setError(null);
                }}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wide transition ${
                  mode === value ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {value === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="label" htmlFor="name">
                  Display name
                </label>
                <input
                  id="name"
                  className="input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Studio name"
                  autoComplete="name"
                />
              </div>
            )}
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                className="input"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@studio.dev"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                className="input"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            {error && (
              <p className="rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">{error}</p>
            )}

            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy ? 'Working…' : mode === 'login' ? 'Enter RoForge' : 'Create workspace'}
            </button>
          </form>

          <p className="mt-5 text-[11px] leading-relaxed text-slate-500">
            Passwords are stored as scrypt hashes. AI provider keys are encrypted with AES-256-GCM on the server and
            never sent back to the browser.
          </p>
        </div>
      </div>
    </div>
  );
}
