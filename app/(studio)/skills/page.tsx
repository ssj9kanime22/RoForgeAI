'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/app/providers';
import { api, formatWhen } from '@/lib/client';
import type { Skill } from '@/lib/types';

export default function SkillsPage() {
  const { toast } = useApp();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [category, setCategory] = useState('all');
  const [editing, setEditing] = useState<Skill | null>(null);
  const [draft, setDraft] = useState({ name: '', category: 'Luau', description: '', content: '', keywords: '' });

  async function load() {
    const data = await api<{ skills: Skill[] }>('/api/skills');
    setSkills(data.skills);
  }

  useEffect(() => {
    void load().catch((error) => toast(error.message, 'error'));
  }, [toast]);

  const categories = ['all', ...Array.from(new Set(skills.map((skill) => skill.category)))];
  const visible = category === 'all' ? skills : skills.filter((skill) => skill.category === category);

  return (
    <div className="space-y-3">
      <div className="panel p-4">
        <h2 className="text-sm font-semibold text-slate-100">AI Skills</h2>
        <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-slate-400">
          Skills are real instruction packs. Before every AI task the agent scores your request against enabled skills and
          injects the matching workflows into the system prompt — the “Skills loaded” list on each task proves which ones
          were used. Edit a skill to change how the AI works on that subject.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {categories.map((value) => (
            <button
              key={value}
              onClick={() => setCategory(value)}
              className={`rounded-md px-2 py-1 text-[10px] uppercase tracking-wide ${
                category === value ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/5'
              }`}
            >
              {value}
            </button>
          ))}
          <label className="btn btn-ghost ml-auto cursor-pointer py-1 text-[10px]">
            Import JSON
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  const parsed = JSON.parse(await file.text());
                  const list = Array.isArray(parsed) ? parsed : [parsed];
                  const data = await api<{ skills: Skill[] }>('/api/skills', {
                    method: 'POST',
                    body: JSON.stringify({ import: list }),
                  });
                  await load();
                  toast(`Imported ${data.skills.length} skill(s)`, 'success');
                } catch (error) {
                  toast(error instanceof Error ? error.message : 'Import failed', 'error');
                }
              }}
            />
          </label>
          <button
            className="btn btn-primary py-1 text-[10px]"
            onClick={() => {
              setEditing(null);
              setDraft({ name: '', category: 'Luau', description: '', content: '', keywords: '' });
            }}
          >
            New skill
          </button>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
        <ul className="space-y-2">
          {visible.map((skill) => (
            <li key={skill.id} className="panel p-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                    {skill.name}
                    {skill.builtIn && <span className="chip text-[8px] text-slate-400">built-in</span>}
                    <span className="chip text-[8px] text-sky-300">{skill.category}</span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{skill.description}</p>
                  <p className="mt-1 text-[10px] text-slate-600">
                    {skill.content.split('\n').length} lines · updated {formatWhen(skill.updatedAt)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <button
                    className={`chip text-[9px] ${skill.enabled ? 'text-emerald-300' : 'text-slate-500'}`}
                    onClick={async () => {
                      await api(`/api/skills/${skill.id}`, { method: 'PATCH', body: JSON.stringify({ enabled: !skill.enabled }) });
                      await load();
                    }}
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
                        keywords: '',
                      });
                    }}
                  >
                    edit
                  </button>
                  {!skill.builtIn && (
                    <button
                      className="text-[10px] text-red-300 hover:underline"
                      onClick={async () => {
                        await api(`/api/skills/${skill.id}`, { method: 'DELETE' });
                        await load();
                      }}
                    >
                      delete
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="panel h-fit p-3">
          <h3 className="text-xs font-semibold text-slate-200">{editing ? `Edit: ${editing.name}` : 'Create a skill'}</h3>
          <div className="mt-2 space-y-2">
            <input className="input py-1.5 text-[11px]" placeholder="Skill name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            <input className="input py-1.5 text-[11px]" placeholder="Category (Luau, DataStore, UI…)" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} />
            <input className="input py-1.5 text-[11px]" placeholder="One-line description" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            <textarea
              className="input min-h-[240px] font-mono text-[11px]"
              placeholder="Instructions the AI must follow: workflows, API rules, pitfalls, checklists…"
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
            />
            <div className="flex gap-1">
              <button
                className="btn btn-primary py-1 text-[10px]"
                disabled={!draft.name.trim() || !draft.content.trim()}
                onClick={async () => {
                  try {
                    if (editing) {
                      await api(`/api/skills/${editing.id}`, { method: 'PATCH', body: JSON.stringify(draft) });
                    } else {
                      await api('/api/skills', { method: 'POST', body: JSON.stringify(draft) });
                    }
                    setEditing(null);
                    setDraft({ name: '', category: 'Luau', description: '', content: '', keywords: '' });
                    await load();
                    toast('Skill saved', 'success');
                  } catch (error) {
                    toast(error instanceof Error ? error.message : 'Save failed', 'error');
                  }
                }}
              >
                {editing ? 'Save skill' : 'Create skill'}
              </button>
              {editing && (
                <button className="btn btn-ghost py-1 text-[10px]" onClick={() => setEditing(null)}>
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
