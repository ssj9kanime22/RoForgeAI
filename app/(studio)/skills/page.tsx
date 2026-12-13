'use client';

import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, formatWhen } from '@/lib/client';
import type { Skill } from '@/lib/types';

interface SkillStats {
  installed: number;
  enabled: number;
  categories: { name: string; count: number }[];
  source: string;
  filesOnDisk: number;
}

const EMPTY_DRAFT = { name: '', category: 'Custom', description: '', content: '', keywords: '' };

export default function SkillsPage() {
  const { toast, tasks } = useApp();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [stats, setStats] = useState<SkillStats | null>(null);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Skill | null>(null);
  const [draft, setDraft] = useState({ ...EMPTY_DRAFT });
  const [importUrl, setImportUrl] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await api<{ skills: Skill[]; stats: SkillStats }>('/api/skills');
    setSkills(data.skills);
    setStats(data.stats);
  }

  useEffect(() => {
    void load().catch((error) => toast(error instanceof Error ? error.message : 'Could not load skills', 'error'));
  }, [toast]);

  const categories = useMemo(() => ['all', ...Array.from(new Set(skills.map((skill) => skill.category)))], [skills]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return skills.filter((skill) => {
      if (category !== 'all' && skill.category !== category) return false;
      if (!needle) return true;
      return (
        skill.name.toLowerCase().includes(needle) ||
        skill.description.toLowerCase().includes(needle) ||
        skill.category.toLowerCase().includes(needle) ||
        skill.slug.includes(needle)
      );
    });
  }, [skills, category, query]);

  const lastTaskWithSkills = useMemo(
    () => tasks.find((task) => (task.payload?.skillsUsed?.length ?? 0) > 0) ?? null,
    [tasks],
  );

  async function toggle(skill: Skill) {
    await api(`/api/skills/${skill.id}`, { method: 'PATCH', body: JSON.stringify({ enabled: !skill.enabled }) });
    await load();
  }

  async function save() {
    try {
      if (editing) {
        await api(`/api/skills/${editing.id}`, { method: 'PATCH', body: JSON.stringify(draft) });
      } else {
        await api('/api/skills', { method: 'POST', body: JSON.stringify(draft) });
      }
      setEditing(null);
      setDraft({ ...EMPTY_DRAFT });
      await load();
      toast(editing ? 'SKILL.md updated' : 'Skill created', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Save failed', 'error');
    }
  }

  async function importFromUrl() {
    if (!importUrl.trim()) return;
    setBusy(true);
    try {
      const data = await api<{ imported: number }>('/api/skills', {
        method: 'PUT',
        body: JSON.stringify({ url: importUrl.trim() }),
      });
      setImportUrl('');
      await load();
      toast(`Imported ${data.imported} skill(s)`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Import failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-100">AI Skills</h2>
          <span className={`chip text-[9px] ${stats?.installed ? 'text-emerald-300' : 'text-amber-300'}`}>
            installed on this branch: {stats?.installed ?? 0}
          </span>
          {stats && (
            <span className="chip text-[9px] text-sky-300">
              {stats.enabled} enabled · {stats.filesOnDisk} SKILL.md on disk
            </span>
          )}
        </div>
        <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-slate-400">
          Every skill is a real <code className="rounded bg-black/40 px-1">.agents/skills/&lt;name&gt;/SKILL.md</code> file
          installed into this workspace. Before each AI task the agent scores your request against enabled skills and injects
          only the matching workflows into the system prompt.
        </p>
        {stats && (
          <p className="mt-1 truncate text-[10px] text-slate-600">Source: {stats.source}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <input
            className="input w-48 py-1 text-[11px]"
            placeholder="Search skills…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {categories.map((value) => (
            <button
              key={value}
              onClick={() => setCategory(value)}
              className={`rounded-md px-2 py-1 text-[10px] ${
                category === value ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/5'
              }`}
            >
              {value}
              {value !== 'all' && (
                <span className="ml-1 text-[9px] opacity-70">
                  {skills.filter((skill) => skill.category === value).length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <input
            className="input w-72 py-1 text-[10px]"
            placeholder="Import from skills.sh or a raw SKILL.md URL (https://…)"
            value={importUrl}
            onChange={(event) => setImportUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void importFromUrl();
            }}
          />
          <button className="btn btn-ghost py-1 text-[10px]" disabled={busy || !importUrl.trim()} onClick={() => void importFromUrl()}>
            {busy ? 'Importing…' : 'Import URL'}
          </button>
          <label className="btn btn-ghost cursor-pointer py-1 text-[10px]">
            Import .md / .json
            <input
              type="file"
              accept=".md,.json,text/markdown,application/json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  const text = await file.text();
                  const payload = file.name.endsWith('.json')
                    ? { skills: JSON.parse(text) }
                    : { skills: text };
                  const data = await api<{ imported: number }>('/api/skills', {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                  });
                  await load();
                  toast(`Imported ${data.imported} skill(s)`, 'success');
                } catch (error) {
                  toast(error instanceof Error ? error.message : 'Import failed', 'error');
                }
              }}
            />
          </label>
          <button
            className="btn btn-primary ml-auto py-1 text-[10px]"
            onClick={() => {
              setEditing(null);
              setDraft({ ...EMPTY_DRAFT });
            }}
          >
            New skill
          </button>
        </div>

        {lastTaskWithSkills && (
          <p className="mt-2 text-[10px] text-slate-500">
            Last task used: {lastTaskWithSkills.payload?.skillsUsed?.join(', ')} — {lastTaskWithSkills.title}
          </p>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
        <ul className="space-y-2">
          {visible.length === 0 && (
            <li className="panel p-4 text-[11px] text-slate-400">
              No skills match that search. Clear the filter, or import one from skills.sh.
            </li>
          )}
          {visible.map((skill) => (
            <li key={skill.id} className="panel p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-100">
                    {skill.name}
                    {skill.builtIn ? (
                      <span className="chip text-[8px] text-slate-400">built-in</span>
                    ) : (
                      <span className="chip text-[8px] text-emerald-300">custom</span>
                    )}
                    <span className="chip text-[8px] text-sky-300">{skill.category}</span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{skill.description}</p>
                  <p className="mt-1 text-[10px] text-slate-600">
                    {skill.slug} · {skill.content.split('\n').length} lines · updated {formatWhen(skill.updatedAt)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <button
                    className={`chip text-[9px] ${skill.enabled ? 'text-emerald-300' : 'text-slate-500'}`}
                    title="Enable or disable this skill"
                    onClick={() => void toggle(skill)}
                  >
                    {skill.enabled ? 'enabled' : 'disabled'}
                  </button>
                  <button
                    className="text-[10px] text-sky-300 hover:underline"
                    onClick={() => {
                      setEditing(skill);
                      setDraft({
                        name: skill.name,
                        category: skill.category,
                        description: skill.description,
                        content: skill.content,
                        keywords: (skill.keywords ?? []).join(', '),
                      });
                    }}
                  >
                    edit SKILL.md
                  </button>
                  {!skill.builtIn && (
                    <button
                      className="text-[10px] text-red-300 hover:underline"
                      onClick={async () => {
                        await api(`/api/skills/${skill.id}`, { method: 'DELETE' });
                        await load();
                        toast('Skill removed', 'success');
                      }}
                    >
                      remove
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="panel h-fit p-3">
          <h3 className="text-xs font-semibold text-slate-200">
            {editing ? `Edit: ${editing.slug}` : 'Create a skill'}
          </h3>
          <p className="mt-1 text-[10px] text-slate-500">
            {editing?.builtIn
              ? 'Built-in skill: edits are stored for your account and survive restarts.'
              : 'Write the SKILL.md body the AI should follow.'}
          </p>
          <div className="mt-2 space-y-2">
            <input
              className="input py-1.5 text-[11px]"
              placeholder="Skill name"
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
            <div className="grid gap-1 sm:grid-cols-2">
              <input
                className="input py-1.5 text-[11px]"
                placeholder="Category"
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value })}
              />
              <input
                className="input py-1.5 text-[11px]"
                placeholder="keywords, comma separated"
                value={draft.keywords}
                onChange={(event) => setDraft({ ...draft, keywords: event.target.value })}
              />
            </div>
            <input
              className="input py-1.5 text-[11px]"
              placeholder="One-line description"
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            />
            <textarea
              className="input min-h-[280px] font-mono text-[11px]"
              placeholder={'# Skill title\n\n**When to use:** …\n\n## Workflow\n1. …\n\n## Rules\n- …'}
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
            />
            <div className="flex gap-1">
              <button
                className="btn btn-primary py-1 text-[10px]"
                disabled={!draft.name.trim() || !draft.content.trim()}
                onClick={() => void save()}
              >
                {editing ? 'Save skill' : 'Create skill'}
              </button>
              {editing && (
                <button
                  className="btn btn-ghost py-1 text-[10px]"
                  onClick={() => {
                    setEditing(null);
                    setDraft({ ...EMPTY_DRAFT });
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
