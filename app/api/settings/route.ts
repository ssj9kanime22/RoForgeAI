import { getSettings, hasSecret, listProviders, saveSettings } from '@/lib/settings';
import { bridgeConfig } from '@/lib/mcp';
import { ok, readJson, route } from '@/lib/http';

export const GET = route(async (user) => {
  const settings = getSettings(user.id);
  const providers = listProviders(user.id);
  const active = providers.find((provider) => provider.id === settings.activeProviderId);
  return ok({
    settings,
    providers,
    bridge: Boolean(bridgeConfig(user.id)),
    github: Boolean(getSettings(user.id).githubRepo && hasSecret(user.id, 'github', 'token')),
    capabilities: {
      text: Boolean(active),
      vision: Boolean(providers.find((provider) => provider.id === (settings.visionProviderId ?? settings.activeProviderId))?.visionModel),
      image: Boolean(providers.find((provider) => provider.id === settings.imageProviderId)?.imageModel),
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
    'maxImageMb',
    'defaultMode',
    'telemetry',
  ] as const;
  const clean: Record<string, unknown> = {};
  for (const key of allowed) if (key in patch) clean[key] = patch[key];
  const settings = saveSettings(user.id, clean as never);
  return ok({ settings });
});
