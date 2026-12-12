import fs from 'node:fs';
import { assetPath, deleteAsset, getAsset, updateAsset } from '@/lib/assets';
import { fail, handleError, ok, readJson, route } from '@/lib/http';
import { requireUser } from '@/lib/auth';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const asset = getAsset(user.id, id);
    const data = await fs.promises.readFile(assetPath(asset));
    const url = new URL(request.url);
    const download = url.searchParams.get('download') === '1';
    return new Response(new Uint8Array(data), {
      headers: {
        'content-type': asset.mime,
        'cache-control': 'private, max-age=3600',
        ...(download ? { 'content-disposition': `attachment; filename="${asset.name}"` } : {}),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export const PATCH = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const body = await readJson<{ name?: string; favorite?: boolean; category?: never; tags?: string[] }>(request);
  return ok({ asset: updateAsset(user.id, id, body) });
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  if (!id) return fail('Asset id is required', 422);
  await deleteAsset(user.id, id);
  return ok({ ok: true });
});
