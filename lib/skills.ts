import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { HttpError } from './auth';
import { find, findOne, insert, newId, now, readTable, remove, update } from './store';
import type { Skill } from './types';

const TABLE = 'skills';

/** Directory holding the installable skills, one folder per skill with a SKILL.md inside. */
export const SKILLS_DIR =
  process.env.ROFORGE_SKILLS_DIR || path.join(process.cwd(), '.agents', 'skills');

export interface SkillFile {
  slug: string;
  name: string;
  title: string;
  category: string;
  description: string;
  keywords: string[];
  content: string;
}

function splitFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const normalised = raw.replace(/\r\n/g, '\n');
  if (!normalised.startsWith('---')) return { meta: {}, body: normalised };
  const end = normalised.indexOf('\n---', 3);
  if (end === -1) return { meta: {}, body: normalised };
  const header = normalised.slice(3, end);
  const body = normalised.slice(end + 4).replace(/^\n+/, '');
  const meta: Record<string, string> = {};
  for (const line of header.split('\n')) {
    const at = line.indexOf(':');
    if (at <= 0) continue;
    const key = line.slice(0, at).trim();
    let value = line.slice(at + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) meta[key] = value;
  }
  return { meta, body };
}

/** Parse a SKILL.md document into a skill record. */
export function parseSkillMd(raw: string, slug: string): SkillFile {
  const { meta, body } = splitFrontmatter(raw);
  const heading = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const name = meta.name || slug;
  const description = meta.description || body.split('\n').find((line) => line.trim() && !line.startsWith('#'))?.trim() || '';
  const keywords = (meta.keywords || '')
    .split(',')
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);
  return {
    slug,
    name,
    title: meta.title || heading || name,
    category: meta.category || 'General',
    description: description.slice(0, 400),
    keywords,
    content: body.trim(),
  };
}

/** Read every installed SKILL.md from disk. */
export function readSkillFiles(): SkillFile[] {
  if (!existsSync(SKILLS_DIR)) return [];
  const files: SkillFile[] = [];
  for (const entry of readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(SKILLS_DIR, entry.name, 'SKILL.md');
    if (!existsSync(file)) continue;
    try {
      files.push(parseSkillMd(readFileSync(file, 'utf8'), entry.name));
    } catch (error) {
      console.warn('[roforge] unreadable skill', entry.name, error);
    }
  }
  return files.sort((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * Synchronise the skills table with the files on disk: new SKILL.md files are installed,
 * edited files refresh their record, and removed built-ins disappear. User-created skills
 * and enable/disable choices are preserved.
 */
export function ensureSkillsSeeded(): void {
  const files = readSkillFiles();
  // Never wipe the library because a checkout lacks .agents/skills.
  if (!files.length) return;
  const rows = readTable<Skill>(TABLE);
  const builtIns = new Map(rows.filter((row) => row.builtIn).map((row) => [row.slug, row]));
  const seen = new Set<string>();

  for (const file of files) {
    seen.add(file.slug);
    const existing = builtIns.get(file.slug);
    if (!existing) {
      insert<Skill>(TABLE, {
        id: newId('skl'),
        userId: null,
        slug: file.slug,
        name: file.name,
        category: file.category,
        description: file.description,
        content: file.content,
        keywords: file.keywords,
        enabled: true,
        builtIn: true,
        createdAt: now(),
        updatedAt: now(),
      });
      continue;
    }
    const changed =
      existing.name !== file.name ||
      existing.category !== file.category ||
      existing.description !== file.description ||
      existing.content !== file.content ||
      (existing.keywords ?? []).join(',') !== file.keywords.join(',');
    if (changed) {
      update<Skill>(TABLE, existing.id, {
        name: file.name,
        category: file.category,
        description: file.description,
        content: file.content,
        keywords: file.keywords,
        updatedAt: now(),
      });
    }
  }

  for (const row of builtIns.values()) {
    if (!seen.has(row.slug)) remove(TABLE, (skill) => skill.id === row.id);
  }
}

export function listSkills(userId: string): Skill[] {
  ensureSkillsSeeded();
  return readTable<Skill>(TABLE)
    .filter((row) => row.builtIn || row.userId === userId)
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export interface SkillStats {
  installed: number;
  enabled: number;
  categories: { name: string; count: number }[];
  source: string;
  filesOnDisk: number;
}

export function skillStats(userId: string): SkillStats {
  const skills = listSkills(userId);
  const files = readSkillsOnDiskCount();
  const categories = new Map<string, number>();
  for (const skill of skills) {
    categories.set(skill.category, (categories.get(skill.category) ?? 0) + 1);
  }
  return {
    installed: skills.length,
    enabled: skills.filter((skill) => skill.enabled).length,
    categories: [...categories.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    source: SKILLS_DIR,
    filesOnDisk: files,
  };
}

function readSkillsOnDiskCount(): number {
  try {
    return readSkillFiles().length;
  } catch {
    return 0;
  }
}

export function createSkill(
  userId: string,
  input: {
    name: string;
    category?: string;
    description?: string;
    content: string;
    slug?: string;
    keywords?: string[];
  },
): Skill {
  const name = (input.name || '').trim().slice(0, 120);
  const content = (input.content || '').trim();
  if (!name) throw new HttpError('A skill needs a name', 422);
  if (!content) throw new HttpError('A skill needs instructions in its SKILL.md', 422);
  const slug = (
    input.slug ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  ).slice(0, 80);
  const skill: Skill = {
    id: newId('skl'),
    userId,
    slug,
    name,
    category: (input.category || 'Custom').slice(0, 60),
    description: (input.description || '').slice(0, 400),
    content: content.slice(0, 60_000),
    keywords: (input.keywords ?? []).map((word) => word.toLowerCase()).slice(0, 40),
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

/** Import skills from pasted JSON, a SKILL.md document, or a skills.sh / raw GitHub URL. */
export function importSkills(userId: string, payload: unknown): Skill[] {
  const list = Array.isArray(payload) ? payload : [payload];
  const created: Skill[] = [];
  for (const item of list) {
    if (typeof item === 'string') {
      const file = parseSkillMd(item, 'imported-skill');
      if (!file.content) continue;
      created.push(
        createSkill(userId, {
          name: file.title,
          category: file.category,
          description: file.description,
          content: file.content,
          slug: file.slug,
        }),
      );
      continue;
    }
    const record = item as Partial<Skill> & { markdown?: string };
    if (record?.markdown) {
      const file = parseSkillMd(record.markdown, record.slug || 'imported-skill');
      created.push(
        createSkill(userId, {
          name: record.name || file.title,
          category: record.category || file.category,
          description: record.description || file.description,
          content: file.content,
          slug: file.slug,
        }),
      );
      continue;
    }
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
  if (!created.length) throw new HttpError('No valid skills found in that import', 422);
  return created;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'make', 'add', 'please', 'want', 'need',
  'create', 'build', 'game', 'roblox', 'script', 'code', 'system', 'use', 'using', 'can', 'you', 'should',
  'would', 'how', 'fix', 'work', 'working', 'stuff', 'thing', 'some', 'when', 'then', 'have', 'does',
]);

/**
 * Pick the skills whose keywords best match a task. Only relevant skills are loaded so the
 * model receives focused instructions instead of the whole library.
 */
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
    for (const keyword of skill.keywords ?? []) {
      if (keyword.includes(' ') ? haystack.includes(keyword) : tokens.has(keyword)) score += 3;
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
    .map((skill) => `## Skill: ${skill.slug} — ${skill.name} (${skill.category})\n${skill.content}`)
    .join('\n\n---\n\n');
  return { prompt, used: matched.map((skill) => skill.name) };
}
