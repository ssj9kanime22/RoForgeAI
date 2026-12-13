'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/app/providers';
import { api } from '@/lib/client';
import Link from 'next/link';

interface BridgeTool {
  name: string;
  description?: string;
  dangerous?: boolean;
  inputSchema?: unknown;
}

export default function RobloxPage() {
  const { bridgeConfigured, settings, refreshSettings, toast, activeProject } = useApp();
  const [health, setHealth] = useState<{ connected: boolean; url?: string; studioName?: string; error?: string; tools?: number } | null>(null);
  const [tools, setTools] = useState<BridgeTool[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [args, setArgs] = useState('{}');
  const [approve, setApprove] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string>('');
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!bridgeConfigured) return;
    setLoading(true);
    try {
      const config = await api<{ url: string }>('/api/roblox?action=config');
      setUrl(config.url);
      const status = await api<{ connected: boolean; error?: string; studioName?: string }>('/api/roblox?action=health');
      setHealth(status);
      if (status.connected) {
        const list = await api<{ tools: BridgeTool[] }>('/api/roblox?action=tools');
        setTools(list.tools ?? []);
        if (!selected && list.tools?.length) setSelected(list.tools[0].name);
      }
    } catch (error) {
      setHealth({ connected: false, error: error instanceof Error ? error.message : 'Bridge unreachable' });
    } finally {
      setLoading(false);
    }
  }, [bridgeConfigured, selected]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = tools.find((tool) => tool.name === selected);
  const dangerous = active ? active.dangerous || /delete|remove|destroy|rename|move|overwrite|clear/i.test(`${active.name} ${active.description ?? ''}`) : false;

  async function run() {
    if (!selected) return;
    let parsed: unknown = {};
    try {
      parsed = args.trim() ? JSON.parse(args) : {};
    } catch {
      toast('Arguments must be valid JSON', 'error');
      return;
    }
    setRunning(true);
    setResult('');
    try {
      const response = await api<{ result?: unknown; error?: string }>('/api/roblox', {
        method: 'POST',
        body: JSON.stringify({ action: 'call', name: selected, args: parsed, approve }),
      });
      setResult(response.error ?? JSON.stringify(response.result, null, 2));
      if (response.error) toast(response.error, 'error');
      else toast('Studio returned a result', 'success');
    } catch (error) {
      setResult(error instanceof Error ? error.message : 'Call failed');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="grid gap-3 xl:grid-cols-[1.1fr_1fr]">
      <section className="panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Roblox Studio connection</h2>
          <span className={`chip text-[9px] ${health?.connected ? 'text-emerald-300' : 'text-amber-300'}`}>
            {loading ? 'checking…' : health?.connected ? 'connected' : 'not connected'}
          </span>
          <button className="btn btn-ghost ml-auto py-1 text-[10px]" onClick={() => void load()}>
            Refresh
          </button>
          <button
            className="btn btn-ghost py-1 text-[10px]"
            onClick={async () => {
              setLoading(true);
              try {
                const response = await api<{ health?: { connected?: boolean; error?: string } }>('/api/roblox', {
                  method: 'POST',
                  body: JSON.stringify({ action: 'reconnect' }),
                });
                toast(
                  response.health?.connected ? 'Bridge reconnected to Studio' : response.health?.error ?? 'Bridge did not reconnect',
                  response.health?.connected ? 'success' : 'error',
                );
                await load();
              } catch (caught) {
                toast(caught instanceof Error ? caught.message : 'Reconnect failed', 'error');
              } finally {
                setLoading(false);
              }
            }}
          >
            Reconnect
          </button>
        </div>

        {!bridgeConfigured ? (
          <div className="mt-3 space-y-2 text-[11px] leading-relaxed text-slate-300">
            <p>The bridge is not configured yet. On the computer that runs Roblox Studio:</p>
            <pre className="overflow-x-auto rounded-lg bg-black/50 p-2 text-[10px] text-sky-200">{`cd roforge\nnpm run bridge`}</pre>
            <p>
              The bridge prints a URL and a one-time token. Paste both below (or in Settings → Roblox Studio bridge). It
              discovers the official Roblox Studio MCP server, lists its real tools, and forwards only approved calls.
            </p>
            <div className="grid gap-1 sm:grid-cols-2">
              <input className="input py-1 text-[11px]" placeholder="http://127.0.0.1:4477" value={url} onChange={(event) => setUrl(event.target.value)} />
              <input className="input py-1 text-[11px]" placeholder="bridge token" type="password" value={token} onChange={(event) => setToken(event.target.value)} />
            </div>
            <button
              className="btn btn-primary py-1 text-[10px]"
              onClick={async () => {
                try {
                  const response = await api<{ health?: { connected?: boolean; error?: string } }>('/api/roblox', {
                    method: 'POST',
                    body: JSON.stringify({ action: 'save', url, token }),
                  });
                  await refreshSettings();
                  setHealth({ connected: Boolean(response.health?.connected), error: response.health?.error });
                  toast(response.health?.connected ? 'Connected' : response.health?.error ?? 'Saved, but the bridge did not answer', response.health?.connected ? 'success' : 'error');
                } catch (error) {
                  toast(error instanceof Error ? error.message : 'Save failed', 'error');
                }
              }}
            >
              Save & connect
            </button>
          </div>
        ) : (
          <>
            <p className="mt-1 text-[11px] text-slate-400">
              {health?.studioName ? `Studio instance: ${health.studioName}` : health?.url ?? url}
              {health?.error ? ` — ${health.error}` : ''}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              Tools are discovered from the MCP server at runtime. Nothing is hardcoded, so unsupported operations fail
              honestly instead of pretending to work. {settings?.autoApproveStudio ? 'Destructive tools are auto-approved in Settings.' : 'Destructive tools always require approval.'}
            </p>

            <div className="mt-3 space-y-2">
              <label className="label">Tool ({tools.length} discovered)</label>
              <select className="input py-1 text-[11px]" value={selected} onChange={(event) => setSelected(event.target.value)}>
                {tools.map((tool) => (
                  <option key={tool.name} value={tool.name}>
                    {tool.name}
                  </option>
                ))}
              </select>
              {active?.description && <p className="text-[10px] text-slate-400">{active.description}</p>}
              <label className="label">Arguments (JSON)</label>
              <textarea
                className="input h-28 font-mono text-[10px]"
                value={args}
                onChange={(event) => setArgs(event.target.value)}
                spellCheck={false}
              />
              <label className="flex items-center gap-1 text-[10px] text-slate-400">
                <input type="checkbox" className="accent-sky-500" checked={approve} onChange={(event) => setApprove(event.target.checked)} />
                I approve running this tool {dangerous ? '(flagged as destructive)' : ''}
              </label>
              <div className="flex flex-wrap gap-1">
                <button className="btn btn-primary py-1 text-[10px]" disabled={running || !selected || (dangerous && !approve)} onClick={() => void run()}>
                  {running ? 'Running…' : 'Run in Studio'}
                </button>
                <Link href="/assistant" className="btn btn-ghost py-1 text-[10px]">
                  Ask AI to use Studio
                </Link>
              </div>
            </div>

            <div className="mt-3">
              <label className="label">Result</label>
              <pre className="max-h-64 overflow-auto rounded-lg bg-black/50 p-2 text-[10px] text-slate-200">
                {result || 'No call yet.'}
              </pre>
            </div>
          </>
        )}
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-semibold text-slate-100">How the bridge works</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-slate-300">
          <li>RoForge starts the Studio MCP server locally (stdio transport).</li>
          <li>It lists the real tool definitions and exposes them to this page and to the AI agent.</li>
          <li>Your browser never talks to the MCP process — the token-protected bridge does, and only for your account.</li>
          <li>Destructive tools (delete, overwrite, mass-edit) require explicit approval.</li>
          <li>If Studio restarts, the bridge reconnects and re-discovers tools.</li>
        </ol>
        <h3 className="mt-3 text-[11px] font-semibold text-slate-200">Example requests</h3>
        <ul className="mt-1 space-y-1 text-[10px] text-slate-400">
          <li>“Create a folder called UFOSystem in ReplicatedStorage and put the required ModuleScripts inside it.”</li>
          <li>“Read the Output window and fix the error in PetService.”</li>
          <li>“Take a screenshot of Studio and describe the UI.”</li>
        </ul>
        <p className="mt-3 text-[10px] text-slate-500">
          {activeProject ? `Active project: ${activeProject.name}.` : 'Select a project to let the agent save Studio changes into it.'}
        </p>
      </section>
    </div>
  );
}
