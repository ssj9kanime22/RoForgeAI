import { providerReadiness, resolveForPurpose, resolveProvider } from '@/lib/settings';
import { complete, generateImage } from '@/lib/providers';
import { fail, ok, readJson, route } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import type { ChatImage, NormalizedMessage, ProviderConfig } from '@/lib/types';

/**
 * Direct AI endpoint used by the studios (UI generation, image generation,
 * code explanation). Long multi-step agent work runs through /api/tasks.
 *
 * Every request is validated against the resolved provider's real readiness
 * before any network call, so a missing key returns a configuration message
 * instead of the provider's raw 401.
 */
export const POST = route(async (user, request) => {
  const body = await readJson<{
    kind?: 'text' | 'json' | 'image';
    prompt?: string;
    system?: string;
    images?: ChatImage[];
    providerId?: string;
    model?: string;
    size?: string;
  }>(request);

  const kind = body.kind ?? 'text';
  const prompt = String(body.prompt ?? '').trim();
  if (!prompt) return fail('prompt is required', 422);

  const settings = getSettings(user.id);
  const maxImages = Math.max(1, Math.min(50, settings.maxImages ?? 50));
  const maxBytes = Math.max(1, settings.maxFileSizeMb ?? 12) * 1024 * 1024;
  const images = (Array.isArray(body.images) ? body.images : [])
    .filter((image) => image && typeof image.data === 'string' && typeof image.mime === 'string')
    .slice(0, maxImages);
  for (const image of images) {
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(image.mime)) {
      return fail(`Unsupported image type ${image.mime}. Use PNG, JPG, WEBP or GIF.`, 422);
    }
    if (image.data.length > maxBytes * 1.4) {
      return fail(`An attached image is larger than ${Math.round(maxBytes / (1024 * 1024))} MB. Resize it and try again.`, 413);
    }
  }

  const purpose: 'text' | 'vision' | 'image' = kind === 'image' ? 'image' : images.length ? 'vision' : 'text';

  let provider: ProviderConfig;
  if (body.providerId) {
    const explicit = resolveProvider(user.id, body.providerId);
    if (!explicit) return fail('That provider no longer exists. Choose another one in Settings → AI Providers.', 404);
    const readiness = providerReadiness({ ...explicit, hasKey: Boolean(explicit.apiKey) }, purpose);
    if (!readiness.ready) return fail(readiness.reason, 428);
    provider = explicit;
  } else {
    const resolved = resolveForPurpose(user.id, purpose);
    if (!resolved.provider) return fail(resolved.reason, 428);
    provider = resolved.provider;
  }

  if (kind === 'image') {
    const image = await generateImage(provider, {
      prompt,
      size: body.size ?? '1024x1024',
      model: body.model,
      images,
    });
    return ok({
      provider: provider.label,
      providerId: provider.id,
      model: image.model,
      dataUrl: image.dataUrl,
      usedReferences: images.length,
    });
  }

  const messages: NormalizedMessage[] = [{ role: 'user', content: prompt, images }];
  const result = await complete(provider, {
    system: body.system ?? 'You are RoForge, an expert Roblox Luau developer and designer. Be precise and practical.',
    messages,
    model: body.model || (purpose === 'vision' ? provider.visionModel : provider.model),
    maxTokens: kind === 'json' ? 4000 : 2000,
    temperature: 0.4,
  });
  return ok({ provider: provider.label, providerId: provider.id, model: result.model, text: result.text, usage: result.usage });
});
