import { listProjects, createProject } from '@/lib/projects';
import { ok, readJson, route } from '@/lib/http';

export const GET = route(async (user) => {
  return ok({ projects: listProjects(user.id) });
});

export const POST = route(async (user, request) => {
  const body = await readJson<{
    name?: string;
    description?: string;
    genre?: string;
    color?: string;
    template?: string;
  }>(request);
  const project = createProject(user.id, {
    name: String(body.name ?? ''),
    description: body.description,
    genre: body.genre,
    color: body.color,
    template: body.template ?? 'simulator',
  });
  return ok({ project }, 201);
});
