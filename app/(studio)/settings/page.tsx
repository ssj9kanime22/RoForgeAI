'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, downloadBlob, downloadText, formatWhen } from '@/lib/client';
import type { ProviderConfig } from '@/lib/types';

interface Template {
  providerId: string;
  label: string;
  kind: string;
  baseUrl: string;
  model: string;
  visionModel: string;
  imageModel: string;
  notes: string;
}

export default function SettingsPage() {
  const { user, settings, providers, capabilities, bridgeConfigured, githubConnected, refreshSettings, refreshProviders, logout, toast, activeProject } = useApp();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [draft, setDraft] = useState<Template | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [testing, setTesting] = useState<string | null>(null);
  const [models, setModels] = useState<Record<string, string[]>>({});
  const [bridge, setBridge] = useState({ url: '', token: '', autoApprove: false });
  const [github, setGithub] = useState({ token: '', repo: settings?.githubRepo ?? '', branch: settings?.githubBranch ?? 'main' });
  const [limits, setLimits] = useState({ maxImages: settings?.maxImages ?? 50, maxImageMb: settings?.maxFileSizeMb ?? 8 });

  useEffect(() => {
    void (async () => {
      const data = await api<{ templates: Template[] }>('/api/providers');
      setTemplates(data.templates);
      const cfg = await api<{ url: string; autoApprove: boolean }>('/api/roblox?action=config');
      setBridge((current) => ({ ...current, url: cfg.url, autoApprove: cfg.autoApprove }));
    })().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!settings) return;
    setLimits({ maxImages: settings.maxImages, maxImageMb: settings.maxFileSizeMb });
    setGithub((current) => ({ ...current, repo: settings.githubRepo, branch: settings.githubBranch }));
  }, [settings]);

  async function patchSettings(patch: Record<string, unknown>) {
    await api('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) });
    await refreshSettings();
  }

  async function saveProvider() {
    if (!draft) return;
    try {
      await api('/api/providers', { method: 'POST', body: JSON.stringify({ ...draft, apiKey }) });
      setDraft(null);
      setApiKey('');
      await refreshProviders();
      toast('Provider saved', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Save failed', 'error');
    }
  }

  async function runTest(provider: ProviderConfig) {
    setTesting(provider.id);
    try {
      const result = await api<{ ok?: boolean; message?: string; error?: string; text?: string }>(`/api/providers/${provider.id}`, {
        method: 'POST',
        body: JSON.stringify({ action: 'test' }),
      });
      if (result.ok === false || result.error) toast(result.error ?? 'Provider test failed', 'error');
      else toast(result.message ?? result.text?.slice(0, 120) ?? 'Provider responded', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Test failed', 'error');
    } finally {
      setTesting(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-slate-100">Account</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-3 text-[11px]">
          <div>
            <p className="text-slate-500">Name</p>
            <p className="text-slate-200">{user?.name}</p>
          </div>
          <div>
            <p className="text-slate-500">Email</p>
            <p className="text-slate-200">{user?.email}</p>
          </div>
          <div>
            <p className="text-slate-500">Member since</p>
            <p className="text-slate-200">{user ? formatWhen(user.createdAt) : ''}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-ghost text-[11px]" onClick={() => void logout()}>Sign out</button>
          <button className="btn btn-ghost text-[11px]" onClick={() => downloadText('roforge-account.json', JSON.stringify({ user: user?.email }, null, 2), 'application/json')} disabled>
            Account export (see Backup)
          </button>
        </div>
      </section>

      <section className="panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-100">AI providers</h2>
          {(['text', 'vision', 'image'] as const).map((purpose) => {
            const state = capabilities.status?.[purpose];
            const tone = state?.ready ? 'text-emerald-300' : state?.status === 'missing' ? 'text-slate-400' : 'text-amber-300';
            return (
              <span key={purpose} className={`chip text-[9px] ${tone}`} title={state?.reason ?? ''}>
                {purpose}: {state?.ready ? 'connected' : state?.status === 'missing' ? 'not configured' : state?.status?.replace('_', ' ')}
              </span>
            );
          })}
        </div>
        {(capabilities.status?.text?.ready === false || capabilities.status?.vision?.ready === false) && (
          <p className="mt-2 rounded-lg border border-amber-400/20 bg-amber-400/5 p-2 text-[10px] leading-relaxed text-amber-200">
            {capabilities.status?.text?.reason}
          </p>
        )}
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Keys are encrypted with AES-256-GCM on the server and never sent to the browser. Any OpenAI-compatible,
          Anthropic-compatible or local Ollama endpoint works — RoForge is not tied to one provider.
        </p>
        <ul className="mt-3 space-y-2">
          {providers.map((provider) => (
            <li key={provider.id} className="rounded-xl border border-sky-400/10 bg-slate-950/40 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-xs font-semibold text-slate-100">{provider.label}</p>
                <span className="chip text-[9px] text-sky-300">{provider.kind}</span>
                {provider.id === settings?.activeProviderId && <span className="chip text-[9px] text-emerald-300">active</span>}
                {provider.hasKey ? (
                  <span className="chip text-[9px] text-emerald-300">key stored</span>
                ) : provider.kind === 'ollama' || /127\.0\.0\.1|localhost/.test(provider.baseUrl) ? (
                  <span className="chip text-[9px] text-sky-300">local · no key needed</span>
                ) : (
                  <span className="chip text-[9px] text-amber-300">missing API key</span>
                )}
                <div className="ml-auto flex flex-wrap gap-1">
                  <button className="text-[10px] text-sky-300 hover:underline" onClick={() => void runTest(provider)}>
                    {testing === provider.id ? 'testing…' : 'test connection'}
                  </button>
                  <button
                    className="text-[10px] text-sky-300 hover:underline"
                    onClick={async () => {
                      const result = await api<{ models: string[]; error?: string }>(`/api/providers/${provider.id}`, {
                        method: 'POST',
                        body: JSON.stringify({ action: 'models' }),
                      });
                      setModels((current) => ({ ...current, [provider.id]: result.models ?? [] }));
                      if (result.error) toast(result.error, 'error');
                    }}
                  >
                    models
                  </button>
                  <button className="text-[10px] text-sky-300 hover:underline" onClick={() => void patchSettings({ activeProviderId: provider.id })}>
                    use for chat
                  </button>
                  <button className="text-[10px] text-sky-300 hover:underline" onClick={() => void patchSettings({ visionProviderId: provider.id })}>
                    vision
                  </button>
                  <button className="text-[10px] text-sky-300 hover:underline" onClick={() => void patchSettings({ imageProviderId: provider.id })}>
                    images
                  </button>
                  <button
                    className="text-[10px] text-red-300 hover:underline"
                    onClick={async () => {
                      await api(`/api/providers/${provider.id}`, { method: 'DELETE' });
                      await refreshProviders();
                    }}
                  >
                    remove
                  </button>
                </div>
              </div>
              <p className="mt-1 text-[10px] text-slate-500">
                {provider.baseUrl} · text: {provider.model || '—'} · vision: {provider.visionModel || '—'} · image: {provider.imageModel || '—'}
              </p>
              {models[provider.id] && (
                <p className="mt-1 max-h-20 overflow-auto text-[10px] text-slate-400">{models[provider.id].join(', ') || 'No models returned'}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
                <input
                  className="input w-40 py-1 text-[10px]"
                  placeholder="model"
                  defaultValue={provider.model}
                  onBlur={async (event) => {
                    if (event.target.value === provider.model) return;
                    await api(`/api/providers/${provider.id}`, { method: 'PATCH', body: JSON.stringify({ model: event.target.value }) });
                    await refreshProviders();
                  }}
                />
                <input
                  className="input w-40 py-1 text-[10px]"
                  placeholder="vision model"
                  defaultValue={provider.visionModel}
                  onBlur={async (event) => {
                    if (event.target.value === provider.visionModel) return;
                    await api(`/api/providers/${provider.id}`, { method: 'PATCH', body: JSON.stringify({ visionModel: event.target.value }) });
                    await refreshProviders();
                  }}
                />
                <input
                  className="input w-40 py-1 text-[10px]"
                  placeholder="new API key"
                  onKeyDown={async (event) => {
                    if (event.key !== 'Enter') return;
                    const value = (event.target as HTMLInputElement).value.trim();
                    if (!value) return;
                    await api(`/api/providers/${provider.id}`, { method: 'PATCH', body: JSON.stringify({ apiKey: value }) });
                    (event.target as HTMLInputElement).value = '';
                    await refreshProviders();
                    toast('Key updated', 'success');
                  }}
                />
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-3 rounded-xl border border-sky-400/10 bg-slate-950/40 p-3">
          <h3 className="text-[11px] font-semibold text-slate-200">Add provider</h3>
          <div className="mt-1 flex flex-wrap gap-1">
            {templates.map((template) => (
              <button
                key={template.providerId}
                className="rounded-md border border-sky-400/15 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-400/40"
                onClick={() => setDraft({ ...template })}
              >
                {template.label}
              </button>
            ))}
          </div>
          {draft && (
            <div className="mt-2 space-y-1.5">
              <p className="text-[10px] text-slate-500">{draft.notes}</p>
              <div className="grid gap-1 sm:grid-cols-2">
                <input className="input py-1 text-[10px]" value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
                <input className="input py-1 text-[10px]" value={draft.baseUrl} onChange={(event) => setDraft({ ...draft, baseUrl: event.target.value })} />
                <input className="input py-1 text-[10px]" placeholder="text model" value={draft.model} onChange={(event) => setDraft({ ...draft, model: event.target.value })} />
                <input className="input py-1 text-[10px]" placeholder="vision model" value={draft.visionModel} onChange={(event) => setDraft({ ...draft, visionModel: event.target.value })} />
                <input className="input py-1 text-[10px]" placeholder="image model" value={draft.imageModel} onChange={(event) => setDraft({ ...draft, imageModel: event.target.value })} />
                <input className="input py-1 text-[10px]" placeholder="API key (not needed for local Ollama)" type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
              </div>
              <div className="flex gap-1">
                <button className="btn btn-primary py-1 text-[10px]" onClick={() => void saveProvider()}>Save provider</button>
                <button className="btn btn-ghost py-1 text-[10px]" onClick={() => setDraft(null)}>Cancel</button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div>
            <label className="label">Max images per task</label>
            <input
              type="number"
              min={1}
              max={50}
              className="input py-1 text-[11px]"
              value={limits.maxImages}
              onChange={(event) => setLimits({ ...limits, maxImages: Number(event.target.value) })}
              onBlur={() => void patchSettings({ maxImages: limits.maxImages })}
            />
          </div>
          <div>
            <label className="label">Max image size (MB)</label>
            <input
              type="number"
              min={1}
              max={40}
              className="input py-1 text-[11px]"
              value={limits.maxImageMb}
              onChange={(event) => setLimits({ ...limits, maxImageMb: Number(event.target.value) })}
              onBlur={() => void patchSettings({ maxFileSizeMb: limits.maxImageMb })}
            />
          </div>
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-slate-100">Roblox Studio bridge</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          Run <code className="rounded bg-black/40 px-1">npm run bridge</code> on the computer with Roblox Studio. It starts
          the local MCP bridge, prints a token, and only accepts connections from this machine or your RoForge account.
          {bridgeConfigured ? ' Bridge URL and token are configured.' : ' Not configured yet.'}
        </p>
        <div className="mt-2 grid gap-1 sm:grid-cols-3">
          <input className="input py-1 text-[11px]" placeholder="http://127.0.0.1:4477" value={bridge.url} onChange={(event) => setBridge({ ...bridge, url: event.target.value })} />
          <input className="input py-1 text-[11px]" placeholder="bridge token" type="password" value={bridge.token} onChange={(event) => setBridge({ ...bridge, token: event.target.value })} />
          <label className="flex items-center gap-1 text-[10px] text-slate-400">
            <input type="checkbox" className="accent-sky-500" checked={bridge.autoApprove} onChange={(event) => setBridge({ ...bridge, autoApprove: event.target.checked })} />
            auto-approve destructive tools
          </label>
        </div>
        <div className="mt-2 flex gap-1">
          <button
            className="btn btn-primary py-1 text-[10px]"
            onClick={async () => {
              const result = await api<{ health?: { connected?: boolean; error?: string } }>('/api/roblox', {
                method: 'POST',
                body: JSON.stringify({ action: 'save', url: bridge.url, token: bridge.token, autoApprove: bridge.autoApprove }),
              });
              await refreshSettings();
              toast(result.health?.connected ? 'Bridge connected' : result.health?.error ?? 'Saved — bridge not reachable yet', result.health?.connected ? 'success' : 'error');
            }}
          >
            Save & test
          </button>
          <button
            className="btn btn-ghost py-1 text-[10px] text-red-300"
            onClick={async () => {
              await api('/api/roblox', { method: 'POST', body: JSON.stringify({ action: 'clear' }) });
              setBridge({ url: '', token: '', autoApprove: false });
              await refreshSettings();
            }}
          >
            Clear
          </button>
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-slate-100">GitHub</h2>
        <p className="mt-1 text-[11px] text-slate-400">
          Push the active project (or the whole RoForge source export) to your own repository. {githubConnected ? 'Token stored.' : 'No token stored yet.'}
        </p>
        <div className="mt-2 grid gap-1 sm:grid-cols-3">
          <input className="input py-1 text-[11px]" placeholder="owner/repo" value={github.repo} onChange={(event) => setGithub({ ...github, repo: event.target.value })} />
          <input className="input py-1 text-[11px]" placeholder="branch" value={github.branch} onChange={(event) => setGithub({ ...github, branch: event.target.value })} />
          <input className="input py-1 text-[11px]" placeholder="personal access token" type="password" value={github.token} onChange={(event) => setGithub({ ...github, token: event.target.value })} />
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          <button
            className="btn btn-primary py-1 text-[10px]"
            onClick={async () => {
              try {
                const result = await api<{ user?: string; repo?: string; error?: string }>('/api/github', {
                  method: 'POST',
                  body: JSON.stringify({ action: 'connect', token: github.token, repo: github.repo, branch: github.branch }),
                });
                await refreshSettings();
                toast(result.error ?? `Connected as ${result.user} → ${result.repo}`, result.error ? 'error' : 'success');
              } catch (error) {
                toast(error instanceof Error ? error.message : 'Connect failed', 'error');
              }
            }}
          >
            Connect & verify
          </button>
          <button
            className="btn btn-ghost py-1 text-[10px]"
            disabled={!activeProject}
            onClick={async () => {
              if (!activeProject) return;
              const result = await api<{ commit?: string; error?: string }>('/api/github', {
                method: 'POST',
                body: JSON.stringify({ action: 'push', projectId: activeProject.id }),
              });
              toast(result.error ?? `Pushed ${result.commit ?? ''}`, result.error ? 'error' : 'success');
            }}
          >
            Push active project
          </button>
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-slate-100">Backup & portability</h2>
        <p className="mt-1 text-[11px] text-slate-400">
          Download every project, script, chat, skill and task as one JSON file. Projects also export as .roforge.zip from the
          Projects page — that same file imports into the desktop app.
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          <button
            className="btn btn-ghost py-1 text-[10px]"
            onClick={async () => {
              const response = await fetch('/api/backup');
              if (!response.ok) throw new Error(`Backup failed (${response.status})`);
              downloadBlob('roforge-workspace-backup.json', await response.blob());
            }}
          >
            Download full backup
          </button>
          <button
            className="btn btn-ghost py-1 text-[10px]"
            onClick={async () => {
              const response = await fetch('/api/projects/export-all');
              if (!response.ok) {
                toast('Export failed', 'error');
                return;
              }
              const blob = await response.blob();
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = 'roforge-all-projects.zip';
              anchor.click();
              URL.revokeObjectURL(url);
            }}
          >
            Export all projects (.zip)
          </button>
        </div>
      </section>
    </div>
  );
}
