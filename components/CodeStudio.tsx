'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, downloadText, formatWhen } from '@/lib/client';
import { describeScript, formatLuau, highlightLuau, LUAU_HINTS } from '@/lib/luau';
import { diffLines, diffStats } from '@/lib/diff';
import type { FileVersion, ProjectFile, ScriptType } from '@/lib/types';

interface OpenTab {
  fileId: string;
  draft: string;
  dirty: boolean;
}

export default function CodeStudio() {
  const { activeProject, toast } = useApp();
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [tabs, setTabs] = useState<OpenTab[]>([]);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [replaceWith, setReplaceWith] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [versions, setVersions] = useState<FileVersion[]>([]);
  const [diffVersion, setDiffVersion] = useState<FileVersion | null>(null);
  const [aiOutput, setAiOutput] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [newPath, setNewPath] = useState('');
  const [newKind, setNewKind] = useState<'script' | 'folder'>('script');
  const [newType, setNewType] = useState<ScriptType>('ModuleScript');
  const [hintOpen, setHintOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const activeFile = useMemo(() => files.find((file) => file.id === activeTab) ?? null, [files, activeTab]);
  const draft = tabs.find((tab) => tab.fileId === activeTab)?.draft ?? activeFile?.content ?? '';
  const dirty = tabs.find((tab) => tab.fileId === activeTab)?.dirty ?? false;

  const load = useCallback(async () => {
    if (!activeProject) {
      setFiles([]);
      return;
    }
    const data = await api<{ files: ProjectFile[] }>(`/api/projects/${activeProject.id}/files`);
    setFiles(data.files.filter((file) => file.kind !== 'folder'));
    setTabs((current) =>
      current
        .map((tab) => {
          const fresh = data.files.find((file) => file.id === tab.fileId);
          return fresh && !tab.dirty ? { ...tab, draft: fresh.content } : tab;
        })
        .filter((tab) => data.files.some((file) => file.id === tab.fileId)),
    );
  }, [activeProject]);

  useEffect(() => {
    void load().catch((error) => toast(error.message, 'error'));
  }, [load, toast]);

  const openFile = useCallback(
    (file: ProjectFile) => {
      setTabs((current) => (current.some((tab) => tab.fileId === file.id) ? current : [...current, { fileId: file.id, draft: file.content, dirty: false }]));
      setActiveTab(file.id);
      setAiOutput(null);
      setDiffVersion(null);
    },
    [],
  );

  const updateDraft = useCallback(
    (value: string) => {
      if (!activeTab) return;
      setTabs((current) => current.map((tab) => (tab.fileId === activeTab ? { ...tab, draft: value, dirty: true } : tab)));
    },
    [activeTab],
  );

  const save = useCallback(async () => {
    if (!activeTab || !activeFile) return;
    const tab = tabs.find((item) => item.fileId === activeTab);
    if (!tab) return;
    const data = await api<{ file: ProjectFile }>(`/api/files/${activeTab}`, {
      method: 'PATCH',
      body: JSON.stringify({ content: tab.draft, label: 'Saved in Code Studio' }),
    });
    setFiles((current) => current.map((file) => (file.id === activeTab ? data.file : file)));
    setTabs((current) => current.map((item) => (item.fileId === activeTab ? { ...item, draft: data.file.content, dirty: false } : item)));
    toast(`${data.file.path} saved (v${data.file.version})`, 'success');
  }, [activeFile, activeTab, tabs, toast]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void save().catch((error) => toast(error.message, 'error'));
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setShowSearch(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, toast]);

  async function loadVersions() {
    if (!activeTab) return;
    const data = await api<{ versions: FileVersion[] }>(`/api/files/${activeTab}?versions=1`);
    setVersions(data.versions);
  }

  function applyReplace(all: boolean) {
    if (!query) return;
    const next = all ? draft.split(query).join(replaceWith) : draft.replace(query, replaceWith);
    updateDraft(next);
  }

  async function ai(action: 'explain' | 'debug' | 'review') {
    if (!activeFile) return;
    setAiBusy(true);
    setAiOutput(null);
    try {
      const prompts: Record<typeof action, string> = {
        explain: 'Explain this Luau script precisely: purpose of each section, data flow between client and server, and anything fragile.',
        debug: 'Find the actual bug in this Luau script. Explain the root cause, then return the complete corrected script in one ```lua block. Preserve unrelated working behavior.',
        review: 'Review this Luau script for Roblox security (server authority, remote validation, DataStore safety) and performance. Be concrete.',
      };
      const data = await api<{ text: string; provider: string; model: string }>('/api/ai', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'text',
          prompt: `${prompts[action]}\n\nFile: ${activeFile.path}\n\n\`\`\`lua\n${draft}\n\`\`\``,
          system: 'You are RoForge, a senior Roblox Luau engineer. Never invent APIs. Keep answers tight and technical.',
        }),
      });
      setAiOutput(`${data.text}\n\n— ${data.provider} / ${data.model}`);
    } catch (error) {
      setAiOutput(`AI request failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    } finally {
      setAiBusy(false);
    }
  }

  function applyAiCode() {
    if (!aiOutput) return;
    const match = aiOutput.match(/```(?:lua|luau)?\s*([\s\S]*?)```/);
    if (!match) {
      toast('The response had no fenced code block to apply', 'error');
      return;
    }
    updateDraft(match[1].trim());
    toast('AI code placed in the editor — review and save', 'info');
  }

  function insertHint(insert: string) {
    const element = textareaRef.current;
    if (!element) {
      updateDraft(`${draft}${insert}`);
      return;
    }
    const start = element.selectionStart;
    const next = `${draft.slice(0, start)}${insert}${draft.slice(element.selectionEnd)}`;
    updateDraft(next);
    requestAnimationFrame(() => {
      element.focus();
      element.selectionStart = element.selectionEnd = start + insert.length;
    });
    setHintOpen(false);
  }

  if (!activeProject) {
    return <div className="panel p-6 text-sm text-slate-400">Select a project in the sidebar to open its scripts.</div>;
  }

  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
  const lines = draft.split('\n');

  return (
    <div className="space-y-3">
      <div className="panel flex flex-wrap items-center gap-2 p-2.5">
        <div className="flex items-center gap-1">
          <select className="input w-auto py-1 text-[11px]" value={newKind} onChange={(event) => setNewKind(event.target.value as 'script' | 'folder')}>
            <option value="script">Script</option>
            <option value="folder">Folder</option>
          </select>
          {newKind === 'script' && (
            <select className="input w-auto py-1 text-[11px]" value={newType} onChange={(event) => setNewType(event.target.value as ScriptType)}>
              <option value="ModuleScript">ModuleScript</option>
              <option value="ServerScript">ServerScript</option>
              <option value="LocalScript">LocalScript</option>
            </select>
          )}
          <input
            className="input w-56 py-1 text-[11px]"
            placeholder="ServerScriptService/Combat/NewSystem"
            value={newPath}
            onChange={(event) => setNewPath(event.target.value)}
          />
          <button
            className="btn btn-ghost py-1 text-[11px]"
            onClick={async () => {
              if (!newPath.trim()) return;
              try {
                await api(`/api/projects/${activeProject.id}/files`, {
                  method: 'POST',
                  body: JSON.stringify({ path: newPath, kind: newKind, scriptType: newKind === 'script' ? newType : undefined }),
                });
                setNewPath('');
                await load();
                toast('Created', 'success');
              } catch (error) {
                toast(error instanceof Error ? error.message : 'Create failed', 'error');
              }
            }}
          >
            Create
          </button>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button className="btn btn-ghost py-1 text-[11px]" onClick={() => setShowSearch((value) => !value)}>
            Search / replace
          </button>
          <button className="btn btn-ghost py-1 text-[11px]" onClick={() => updateDraft(formatLuau(draft))}>
            Format
          </button>
          <button className="btn btn-ghost py-1 text-[11px]" onClick={() => void ai('explain')} disabled={aiBusy}>
            Explain
          </button>
          <button className="btn btn-ghost py-1 text-[11px]" onClick={() => void ai('debug')} disabled={aiBusy}>
            Debug
          </button>
          <button className="btn btn-ghost py-1 text-[11px]" onClick={() => void ai('review')} disabled={aiBusy}>
            Security review
          </button>
          <button
            className="btn btn-ghost py-1 text-[11px]"
            onClick={() => void downloadText(`${activeFile?.path.split('/').pop() ?? 'script'}.lua`, draft)}
          >
            Export .lua
          </button>
          <button className="btn btn-primary py-1 text-[11px]" onClick={() => void save()} disabled={!activeFile}>
            {dirty ? 'Save *' : 'Save'}
          </button>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[240px_1fr]">
        <aside className="panel max-h-[70vh] overflow-y-auto p-2">
          <p className="px-1 pb-1 text-[10px] uppercase tracking-wider text-slate-500">Explorer · {files.length} scripts</p>
          <ul className="space-y-0.5">
            {sorted.map((file) => {
              const depth = file.path.split('/').length - 1;
              return (
                <li key={file.id}>
                  <button
                    onClick={() => openFile(file)}
                    className={`flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px] ${
                      activeTab === file.id ? 'bg-blue-600/30 text-white' : 'text-slate-400 hover:bg-white/5'
                    }`}
                    style={{ paddingLeft: 6 + depth * 10 }}
                    title={`${file.path} — ${describeScript(file.content)}`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${file.scriptType === 'ServerScript' ? 'bg-emerald-400' : file.scriptType === 'LocalScript' ? 'bg-sky-400' : 'bg-violet-400'}`} />
                    <span className="truncate">{file.path.split('/').pop()}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="panel flex min-h-[60vh] flex-col overflow-hidden">
          <div className="flex flex-wrap items-center gap-1 border-b border-sky-400/10 px-2 py-1.5">
            {tabs.map((tab) => {
              const file = files.find((item) => item.id === tab.fileId);
              return (
                <div
                  key={tab.fileId}
                  className={`flex items-center gap-1.5 rounded-t-md px-2 py-1 text-[11px] ${
                    activeTab === tab.fileId ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <button onClick={() => setActiveTab(tab.fileId)}>
                    {file?.path.split('/').pop() ?? 'script'}
                    {tab.dirty ? ' *' : ''}
                  </button>
                  <button
                    className="text-slate-600 hover:text-red-300"
                    onClick={() => {
                      setTabs((current) => current.filter((item) => item.fileId !== tab.fileId));
                      if (activeTab === tab.fileId) setActiveTab(tabs.find((item) => item.fileId !== tab.fileId)?.fileId ?? null);
                    }}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
            {activeFile && (
              <span className="ml-auto flex items-center gap-2 text-[10px] text-slate-500">
                <span>{activeFile.scriptType}</span>
                <button className="hover:text-sky-300" onClick={() => void loadVersions()}>versions ({activeFile.version})</button>
                <button
                  className="hover:text-red-300"
                  onClick={async () => {
                    if (!window.confirm(`Delete ${activeFile.path}?`)) return;
                    await api(`/api/files/${activeFile.id}`, { method: 'DELETE' });
                    setTabs((current) => current.filter((item) => item.fileId !== activeFile.id));
                    setActiveTab(null);
                    await load();
                  }}
                >
                  delete
                </button>
              </span>
            )}
          </div>

          {showSearch && (
            <div className="flex flex-wrap items-center gap-1 border-b border-sky-400/10 bg-slate-950/60 px-2 py-1.5">
              <input className="input w-40 py-1 text-[11px]" placeholder="Find" value={query} onChange={(event) => setQuery(event.target.value)} />
              <input className="input w-40 py-1 text-[11px]" placeholder="Replace" value={replaceWith} onChange={(event) => setReplaceWith(event.target.value)} />
              <button className="btn btn-ghost py-1 text-[10px]" onClick={() => applyReplace(false)}>Replace</button>
              <button className="btn btn-ghost py-1 text-[10px]" onClick={() => applyReplace(true)}>Replace all</button>
              <span className="text-[10px] text-slate-500">
                {query ? `${draft.split(query).length - 1} match(es)` : 'Ctrl/Cmd+F opens this'}
              </span>
            </div>
          )}

          {diffVersion && activeFile ? (
            <div className="max-h-[60vh] overflow-auto p-2 font-mono text-[11px]">
              <div className="mb-2 flex items-center gap-2 px-1">
                <span className="text-slate-400">v{diffVersion.label} → current</span>
                <span className="text-emerald-300">+{diffStats(diffLines(diffVersion.content, draft)).added}</span>
                <span className="text-red-300">-{diffStats(diffLines(diffVersion.content, draft)).removed}</span>
                <button
                  className="btn btn-ghost ml-auto py-0.5 text-[10px]"
                  onClick={async () => {
                    const data = await api<{ file: ProjectFile }>(`/api/files/${activeFile.id}`, {
                      method: 'POST',
                      body: JSON.stringify({ restoreVersionId: diffVersion.id }),
                    });
                    updateDraft(data.file.content);
                    setDiffVersion(null);
                    await load();
                    toast('Version restored into the editor — save to keep it', 'success');
                  }}
                >
                  Restore this version
                </button>
                <button className="btn btn-ghost py-0.5 text-[10px]" onClick={() => setDiffVersion(null)}>Close</button>
              </div>
              {diffLines(diffVersion.content, draft).map((line, index) => (
                <div
                  key={index}
                  className={`whitespace-pre-wrap px-2 ${
                    line.type === 'add' ? 'bg-emerald-500/10 text-emerald-200' : line.type === 'del' ? 'bg-red-500/10 text-red-200' : 'text-slate-400'
                  }`}
                >
                  <span className="mr-2 inline-block w-6 text-right text-slate-600">{line.left ?? ''}</span>
                  <span className="mr-2 inline-block w-6 text-right text-slate-600">{line.right ?? ''}</span>
                  {line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' '} {line.text || ' '}
                </div>
              ))}
            </div>
          ) : activeFile ? (
            <div className="relative flex min-h-[52vh] flex-1 overflow-hidden bg-[#060c1b]">
              <div ref={gutterRef} className="select-none overflow-hidden border-r border-sky-400/10 bg-black/20 py-2 text-right font-mono text-[11px] leading-[18px] text-slate-600">
                {lines.map((_, index) => (
                  <div key={index} className="px-2">{index + 1}</div>
                ))}
              </div>
              <div className="relative min-w-0 flex-1">
                <pre
                  aria-hidden
                  className="pointer-events-none absolute inset-0 overflow-auto whitespace-pre-wrap break-words p-2 font-mono text-[11px] leading-[18px] text-slate-200"
                  dangerouslySetInnerHTML={{ __html: `${highlightLuau(draft)}\n` }}
                />
                <textarea
                  ref={textareaRef}
                  spellCheck={false}
                  value={draft}
                  onChange={(event) => updateDraft(event.target.value)}
                  onScroll={(event) => {
                    const target = event.currentTarget.previousElementSibling as HTMLElement | null;
                    if (target) target.scrollTop = event.currentTarget.scrollTop;
                    if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
                  }}
                  className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre-wrap break-words bg-transparent p-2 font-mono text-[11px] leading-[18px] text-transparent caret-sky-300 outline-none"
                  style={{ WebkitTextFillColor: 'transparent' }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-xs text-slate-500">
              Open a script from the explorer to edit it. Changes save with Ctrl/Cmd+S.
            </div>
          )}

          <div className="border-t border-sky-400/10 px-2 py-1.5">
            <button className="text-[10px] uppercase tracking-wide text-sky-300" onClick={() => setHintOpen((value) => !value)}>
              {hintOpen ? 'Hide' : 'Show'} Luau completions
            </button>
            {hintOpen && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {LUAU_HINTS.map((hint) => (
                  <button
                    key={hint.label}
                    onClick={() => insertHint(hint.insert)}
                    className="rounded border border-sky-400/20 bg-slate-950/60 px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-sky-400/50"
                    title={hint.detail}
                  >
                    {hint.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {versions.length > 0 && (
        <section className="panel p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200">Version history</h3>
            <button className="text-[10px] text-slate-500 hover:text-slate-300" onClick={() => setVersions([])}>close</button>
          </div>
          <ul className="space-y-1">
            {versions.map((version) => (
              <li key={version.id} className="flex items-center gap-2 text-[11px]">
                <span className="chip text-[9px] text-slate-400">{version.label}</span>
                <span className="text-slate-500">{formatWhen(version.createdAt)}</span>
                <span className="text-slate-600">{version.content.split('\n').length} lines</span>
                <button className="ml-auto text-sky-300 hover:underline" onClick={() => setDiffVersion(version)}>diff vs current</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {aiOutput && (
        <section className="panel p-3">
          <div className="mb-2 flex items-center gap-2">
            <h3 className="text-xs font-semibold text-slate-200">AI analysis</h3>
            {aiOutput.includes('```') && (
              <button className="btn btn-ghost ml-auto py-0.5 text-[10px]" onClick={applyAiCode}>Apply code to editor</button>
            )}
            <button className="btn btn-ghost py-0.5 text-[10px]" onClick={() => setAiOutput(null)}>Close</button>
          </div>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-black/40 p-2 text-[11px] leading-relaxed text-slate-300">{aiOutput}</pre>
        </section>
      )}
    </div>
  );
}
