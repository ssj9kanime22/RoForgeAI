import { PROVIDER_TEMPLATES, listProviders, saveProvider } from '@/lib/settings';
import { ok, readJson, route } from '@/lib/http';
import type { ProviderConfig } from '@/lib/types';

export const GET = route(async (user) => ok({ providers: listProviders(user.id), templates: PROVIDER_TEMPLATES }));

export const POST = route(async (user, request) => {
  const body = await readJson<Partial<ProviderConfig> & { providerId?: string; apiKey?: string }>(request);
  const provider = saveProvider(user.id, {
    ...body,
    providerId: String(body.providerId ?? 'custom'),
    kind: (body.kind ?? 'openai') as ProviderConfig['kind'],
  });
  return ok({ provider }, 201);
});
