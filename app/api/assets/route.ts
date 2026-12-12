import { listAssets, saveAsset } from '@/lib/assets';
import { fail, ok, route } from '@/lib/http';

export const GET = route(async (user, request) => {
  const url = new URL(request.url);
  const assets = listAssets(user.id, {
    projectId: url.searchParams.get('projectId') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
    q: url.searchParams.get('q') ?? undefined,
  });
  return ok({ assets });
});

export const POST = route(async (user, request) => {
  const form = await request.formData();
  const files = form.getAll('file').filter((entry): entry is File => entry instanceof File);
  if (files.length === 0) return fail('No files were uploaded', 422);
  const projectId = form.get('projectId');
  const category = form.get('category');
  const saved = [];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    saved.push(
      await saveAsset(user.id, {
        name: file.name,
        mime: file.type,
        data: buffer,
        projectId: typeof projectId === 'string' && projectId ? projectId : null,
        category: typeof category === 'string' && category ? (category as never) : undefined,
      }),
    );
  }
  return ok({ assets: saved }, 201);
});
