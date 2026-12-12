import { listProjects } from '@/lib/projects';
import { buildZip } from '@/lib/zip';
import { ok, route } from '@/lib/http';

/** Bundles every project of this user into one downloadable .zip. */
export const GET = route(async (user) => {
  const projects = listProjects(user.id);
  const zip = await buildZip(
    await Promise.all(
      projects.map(async (project) => ({ projectId: project.id, name: project.name })),
    ),
  );
  return new Response(new Uint8Array(zip), {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': 'attachment; filename="roforge-all-projects.zip"',
      'cache-control': 'no-store',
    },
  });
});
