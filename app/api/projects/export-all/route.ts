import JSZip from 'jszip';
import { listFiles, listProjects, projectMemory, slugify } from '@/lib/projects';
import { route } from '@/lib/http';

/** Bundles every project of this user into one downloadable .zip. */
export const GET = route(async (user) => {
  const projects = listProjects(user.id);
  const zip = new JSZip();

  for (const project of projects) {
    const root = zip.folder(slugify(project.name))!;
    const files = listFiles(project.id);
    root.file(
      'project.json',
      JSON.stringify(
        {
          format: 'roforge-project',
          version: 1,
          project: {
            name: project.name,
            description: project.description,
            genre: project.genre,
            color: project.color,
          },
          files: files.map((file) => ({ path: file.path, kind: file.kind, scriptType: file.scriptType, content: file.content })),
          memory: projectMemory(project.id).map((entry) => ({ kind: entry.kind, content: entry.content })),
        },
        null,
        2,
      ),
    );
    for (const file of files) {
      if (file.kind === 'folder') continue;
      root.file(file.path, file.content ?? '');
    }
  }

  zip.file(
    'roforge-manifest.json',
    JSON.stringify({ format: 'roforge-bundle', version: 1, projects: projects.map((project) => project.name) }, null, 2),
  );

  const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return new Response(new Uint8Array(data), {
    headers: {
      'content-type': 'application/zip',
      'content-disposition': 'attachment; filename="roforge-all-projects.zip"',
      'cache-control': 'no-store',
    },
  });
});
