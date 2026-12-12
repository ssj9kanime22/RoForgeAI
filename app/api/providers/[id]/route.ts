import { deleteProvider, resolveProvider, saveProvider } from '@/lib/settings';
import { listModels, testProvider } from '@/lib/providers';
import { fail, ok, readJson, route } from '@/lib/http';
import type { ProviderConfig } from '@/lib/types';

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const body = await readJson<Partial<ProviderConfig> & { apiKey?: string }>(request);
  const existing = resolveProvider(user.id, id);
  if (!existing) return fail('Provider not found', 404);
  const provider = saveProvider(user.id, {
    ...existing,
    ...body,
    id,
    providerId: existing.providerId,
    kind: (body.kind ?? existing.kind) as ProviderConfig['kind'],
  });
  return ok({ provider });
});

export const POST = route<Ctx>(async (user, request, ctx) => {
  const { id } = await ctx.params;
  const body = await readJson<{ action?: string }>(request);
  const config = resolveProvider(user.id, id);
  if (!config) return fail('Provider not found', 404);
  if (body.action === 'models') {
    try {
      return ok({ models: await listModels(config) });
    } catch (error) {
      return ok({ models: [], error: error instanceof Error ? error.message : 'Model listing failed' });
    }
  }
  const result = await testProvider(config);
  return ok(result);
});

export const DELETE = route<Ctx>(async (user, _request, ctx) => {
  const { id } = await ctx.params;
  deleteProvider(user.id, id);
  return ok({ ok: true });
});
