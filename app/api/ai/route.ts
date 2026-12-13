import { resolveActiveProvider, resolveProvider } from '@/lib/settings';
import { complete, generateImage } from '@/lib/providers';
import { fail, ok, readJson, route } from '@/lib/http';
import type { ChatImage, NormalizedMessage } from '@/lib/types';

/**
 * Direct AI endpoint used by the studios (UI generation, image generation,
 * code explanation). Long multi-step agent work runs through /api/tasks.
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

  if (kind === 'image') {
    const provider =
      (body.providerId ? resolveProvider(user.id, body.providerId) : null) ??
      resolveActiveProvider(user.id, 'image');
    if (!provider) {
      return fail('No image provider configured. Add one in Settings → AI Providers (OpenAI gpt-image-1 or an OpenAI-compatible image endpoint).', 422);
    }
    const image = await generateImage(provider, { prompt, size: body.size ?? '1024x1024', model: body.model });
    return ok({ provider: provider.label, model: image.model, dataUrl: image.dataUrl });
  }

  const provider =
    (body.providerId ? resolveProvider(user.id, body.providerId) : null) ??
    resolveActiveProvider(user.id, body.images?.length ? 'vision' : 'text');
  if (!provider) {
    return fail(
      'No AI provider configured. Open Settings → AI Providers to add an OpenAI-compatible, Anthropic or local Ollama provider.',
      422,
    );
  }

  const messages: NormalizedMessage[] = [
    {
      role: 'user',
      content: prompt,
      images: (body.images ?? []).slice(0, 50),
    },
  ];
  const result = await complete(provider, {
    system: body.system ?? 'You are RoForge, an expert Roblox Luau developer and designer. Be precise and practical.',
    messages,
    model: body.model || (body.images?.length ? provider.visionModel : provider.model),
    maxTokens: kind === 'json' ? 4000 : 2000,
    temperature: 0.4,
  });
  return ok({ provider: provider.label, model: result.model, text: result.text, usage: result.usage });
});
