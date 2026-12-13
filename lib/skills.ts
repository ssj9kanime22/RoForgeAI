import { find, findOne, insert, newId, now, readTable, remove, update } from './store';
import { HttpError } from './auth';
import { SEED_SKILLS } from './skills/seed';
import type { Skill } from './types';

const TABLE = 'skills';

function seeded(): boolean {
  return readTable<Skill>(TABLE).some((skill) => skill.builtIn);
}

export function ensureSkillsSeeded(): void {
  if (seeded()) return;
  const rows: Skill[] = SEED_SKILLS.map((seed) => ({
    id: newId('skl'),
    userId: null,
    slug: seed.slug,
    name: seed.name,
    category: seed.category,
    description: seed.description,
    content: seed.content,
    enabled: true,
    builtIn: true,
    createdAt: now(),
    updatedAt: now(),
  }));
  for (const row of rows) insert(TABLE, row);
}

/** Built-in skills are shared; user skills are private to their account. */
export function listSkills(userId: string): Skill[] {
  ensureSkillsSeeded();
  return find<Skill>(TABLE, (skill) => skill.builtIn || skill.userId === userId).sort((a, b) =>
    a.category.localeCompare(b.category) || a.name.localeCompare(b.name),
  );
}

export function createSkill(
  userId: string,
  input: { name: string; category?: string; description?: string; content: string; slug?: string; keywords?: string[] },
): Skill {
  const name = (input.name || '').trim();
  if (!name) throw new HttpError('Skill name is required', 422);
  if (!input.content?.trim()) throw new HttpError('Skill content is required', 422);
  const slug =
    (input.slug || name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || newId('skill');
  const skill: Skill = {
    id: newId('skl'),
    userId,
    slug,
    name,
    category: input.category?.trim() || 'Custom',
    description: input.description?.trim() || '',
    content: input.content,
    keywords: input.keywords ?? [],
    enabled: true,
    builtIn: false,
    createdAt: now(),
    updatedAt: now(),
  };
  insert(TABLE, skill);
  return skill;
}

export function updateSkill(userId: string, id: string, patch: Partial<Skill>): Skill {
  const existing = findOne<Skill>(TABLE, (skill) => skill.id === id);
  if (!existing) throw new HttpError('Skill not found', 404);
  if (!existing.builtIn && existing.userId !== userId) throw new HttpError('Not allowed', 403);
  const allowed: Partial<Skill> = {};
  if (typeof patch.name === 'string') allowed.name = patch.name.slice(0, 120);
  if (typeof patch.category === 'string') allowed.category = patch.category.slice(0, 60);
  if (typeof patch.description === 'string') allowed.description = patch.description.slice(0, 400);
  if (typeof patch.content === 'string') allowed.content = patch.content.slice(0, 60_000);
  if (typeof patch.enabled === 'boolean') allowed.enabled = patch.enabled;
  allowed.updatedAt = now();
  return update<Skill>(TABLE, id, allowed) as Skill;
}

export function deleteSkill(userId: string, id: string): void {
  const existing = findOne<Skill>(TABLE, (skill) => skill.id === id);
  if (!existing) throw new HttpError('Skill not found', 404);
  if (existing.builtIn) throw new HttpError('Built-in skills can be disabled but not deleted', 403);
  if (existing.userId !== userId) throw new HttpError('Not allowed', 403);
  remove(TABLE, (skill) => skill.id === id);
}

export function importSkills(userId: string, payload: unknown): Skill[] {
  const list = Array.isArray(payload) ? payload : [payload];
  const created: Skill[] = [];
  for (const item of list) {
    const record = item as Partial<Skill>;
    if (!record?.name || !record?.content) continue;
    created.push(
      createSkill(userId, {
        name: record.name,
        category: record.category,
        description: record.description,
        content: record.content,
        slug: record.slug,
      }),
    );
  }
  if (!created.length) throw new HttpError('No valid skills found in that file', 422);
  return created;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'make', 'add', 'please', 'want', 'need', 'create',
  'build', 'game', 'roblox', 'script', 'code', 'system', 'use', 'using', 'can', 'you', 'should', 'would', 'how',
]);

/** Pick the skills whose keywords best match the task text. */
export function matchSkills(userId: string, text: string, limit = 6): Skill[] {
  const skills = listSkills(userId).filter((skill) => skill.enabled);
  const haystack = text.toLowerCase();
  const tokens = new Set(
    haystack
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 2 && !STOP_WORDS.has(token)),
  );

  const scored = skills.map((skill) => {
    const name = skill.name.toLowerCase();
    const slugWords = skill.slug.split('-');
    let score = 0;
    for (const word of slugWords) {
      if (word.length > 2 && haystack.includes(word)) score += 3;
    }
    for (const token of tokens) {
      if (name.includes(token)) score += 2;
      if (skill.description.toLowerCase().includes(token)) score += 1;
      if (skill.category.toLowerCase().includes(token)) score += 1;
    }
    if (haystack.includes(name)) score += 5;
    return { skill, score };
  });

  return scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.skill);
}

export function skillsForPrompt(userId: string, text: string): { prompt: string; used: string[] } {
  const matched = matchSkills(userId, text);
  if (!matched.length) return { prompt: '', used: [] };
  const prompt = matched
    .map((skill) => `## Skill: ${skill.name} (${skill.category})\n${skill.content}`)
    .join('\n\n');
  return { prompt, used: matched.map((skill) => skill.name) };
}
