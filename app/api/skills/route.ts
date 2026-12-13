import { createSkill, importSkills, listSkills, parseSkillMd, skillStats } from '@/lib/skills';
import { fail, ok, readJson, route } from '@/lib/http';

export const GET = route(async (user) =>
  ok({ skills: listSkills(user.id), stats: skillStats(user.id) }),
);

export const POST = route(async (user, request) => {
  const body = await readJson<{
    name?: string;
    category?: string;
    description?: string;
    content?: string;
    keywords?: string[];
    markdown?: string;
  }>(request);

  // Accept a full SKILL.md document as well as explicit fields.
  if (body.markdown && !body.name) {
    const parsed = parseSkillMd(body.markdown, 'custom-skill');
    const skill = createSkill(user.id, {
      name: parsed.title,
      category: parsed.category,
      description: parsed.description,
      content: parsed.content,
      keywords: parsed.keywords,
    });
    return ok({ skill }, 201);
  }

  const skill = createSkill(user.id, {
    name: String(body.name ?? ''),
    category: body.category ?? 'Custom',
    description: body.description ?? '',
    content: String(body.content ?? ''),
    keywords: body.keywords ?? [],
  });
  return ok({ skill }, 201);
});

const BLOCKED_HOSTS = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/i;

function assertPublicHttps(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('That is not a valid URL');
  }
  if (url.protocol !== 'https:') throw new Error('Skill imports must use an https URL');
  if (BLOCKED_HOSTS.test(url.hostname)) throw new Error('Local addresses cannot be imported');
  return url;
}

export const PUT = route(async (user, request) => {
  const body = await readJson<{ url?: string; skills?: unknown }>(request);

  // Import a SKILL.md from skills.sh, GitHub raw or any public https document.
  if (body.url) {
    const url = assertPublicHttps(body.url.trim());
    const response = await fetch(url, {
      headers: { accept: 'text/markdown,text/plain,*/*' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return fail(`Import failed: ${url.host} responded ${response.status}`, 502);
    const text = (await response.text()).slice(0, 200_000);
    if (!text.trim()) return fail('That URL returned an empty document', 422);
    const skills = importSkills(user.id, text);
    return ok({ skills, imported: skills.length, source: url.toString() }, 201);
  }

  const payload = body.skills ?? body;
  const skills = importSkills(user.id, payload);
  return ok({ skills, imported: skills.length }, 201);
});
