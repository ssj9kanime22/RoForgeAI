import { getSettings, hasSecret, listProviders, providerReadiness, saveSettings } from '@/lib/settings';
import { bridgeConfig } from '@/lib/mcp';
import { ok, readJson, route } from '@/lib/http';
import type { ProviderPurpose } from '@/lib/settings';

const PURPOSES: ProviderPurpose[] = ['text', 'vision', 'image'];

export const GET = route(async (user) => {
  const settings = getSettings(user.id);
  const providers = listProviders(user.id);

  // Report what each purpose will actually use, including why it is not ready.
  const status = {} as Record<ProviderPurpose, ReturnType<typeof providerReadiness>>;
  for (const purpose of PURPOSES) {
    const selectedId =
      purpose === 'vision'
        ? settings.visionProviderId
        : purpose === 'image'
          ? settings.imageProviderId
          : settings.activeProviderId;
    const provider =
      providers.find((entry) => entry.id === selectedId) ??
      providers.find((entry) => entry.enabled) ??
      null;
    status[purpose] = provider
      ? providerReadiness(provider, purpose)
      : {
          status: 'missing',
          ready: false,
          reason:
            'No AI provider is configured. Open Settings → AI Providers, pick a template, paste your key and save. Everything else in RoForge works without one.',
        };
  }

  return ok({
    settings,
    providers,
    status,
    bridge: Boolean(bridgeConfig(user.id)),
    github: Boolean(settings.githubRepo && hasSecret(user.id, 'github', 'token')),
    capabilities: {
      text: status.text.ready,
      vision: status.vision.ready,
      image: status.image.ready,
      status,
    },
  });
});

export const PATCH = route(async (user, request) => {
  const patch = await readJson<Record<string, unknown>>(request);
  const allowed = [
    'theme',
    'activeProviderId',
    'visionProviderId',
    'imageProviderId',
    'autoApproveStudio',
    'maxImages',
    'maxFileSizeMb',
    'defaultMode',
    'telemetry',
    'bridgeUrl',
    'offlineMode',
    'reducedMotion',
  ] as const;
  const clean: Record<string, unknown> = {};
  for (const key of allowed) if (key in patch) clean[key] = patch[key];
  const settings = saveSettings(user.id, clean as never);
  return ok({ settings });
});
