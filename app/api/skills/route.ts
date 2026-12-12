import { createSkill, importSkills, listSkills } from '@/lib/skills';
import { ok, readJson, route } from '@/lib/http';

export const GET = route(async (user) => ok({ skills: listSkills(user.id) }));

export const POST = route(async (user, request) => {
  const body = await readJson<{
    name?: string;
    category?: string;
    description?: string;
    content?: string;
    keywords?: string[];
  }>(request);
  const skill = createSkill(user.id, {
    name: String(body.name ?? ''),
    category: body.category ?? 'Custom',
    description: body.description ?? '',
    content: String(body.content ?? ''),
    keywords: body.keywords ?? [],
  });
  return ok({ skill }, 201);
});

export const PUT = route(async (user, request) => {
  const body = await readJson<unknown>(request);
  const skills = importSkills(user.id, body);
  return ok({ skills, imported: skills.length }, 201);
});
