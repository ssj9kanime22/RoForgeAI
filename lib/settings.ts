import { decrypt, encrypt } from './crypto';
import { needsApiKey, providerLabel } from './providers';
import { find, findOne, insert, now, newId, remove, update } from './store';
import type { ProviderConfig, Secret, UserSettings } from './types';

const SETTINGS_TABLE = 'settings';

export function defaultSettings(userId: string): UserSettings {
  return {
    userId,
    theme: 'navy',
    activeProviderId: null,
    visionProviderId: null,
    imageProviderId: null,
    autoApproveStudio: false,
    bridgeUrl: 'http://127.0.0.1:4477',
    githubRepo: '',
    githubBranch: 'main',
    githubFolder: '',
    githubUser: '',
    aiPanelWidth: 400,
    aiPanelOpen: true,
    reducedMotion: false,
    offlineMode: false,
    maxImages: 50,
    maxFileSizeMb: 8,
    updatedAt: now(),
  };
}

export function getSettings(userId: string): UserSettings {
  const stored = findOne<UserSettings & { id: string }>(SETTINGS_TABLE, (row) => row.userId === userId);
  if (!stored) {
    const created = { id: newId('set'), ...defaultSettings(userId) };
    insert(SETTINGS_TABLE, created);
    return stripSecrets(created);
  }
  return stripSecrets(stored);
}

function stripSecrets(settings: UserSettings): UserSettings {
  return {
    ...settings,
    hasBridgeToken: hasSecret(settings.userId, 'bridge', 'bridge'),
    hasGithubToken: hasSecret(settings.userId, 'github', 'github'),
  };
}

export function saveSettings(userId: string, patch: Partial<UserSettings>): UserSettings {
  const stored = findOne<UserSettings & { id: string }>(SETTINGS_TABLE, (row) => row.userId === userId);
  const allowed: Partial<UserSettings> = {};
  const keys: (keyof UserSettings)[] = [
    'theme',
    'activeProviderId',
    'visionProviderId',
    'imageProviderId',
    'autoApproveStudio',
    'bridgeUrl',
    'githubRepo',
    'githubBranch',
    'githubFolder',
    'githubUser',
    'aiPanelWidth',
    'aiPanelOpen',
    'reducedMotion',
    'offlineMode',
    'maxImages',
    'maxFileSizeMb',
  ];
  for (const key of keys) {
    if (key in patch) {
      (allowed as Record<string, unknown>)[key] = patch[key];
    }
  }
  allowed.updatedAt = now();
  if (!stored) {
    const created = { id: newId('set'), ...defaultSettings(userId), ...allowed };
    insert(SETTINGS_TABLE, created);
    return stripSecrets(created);
  }
  const next = update<UserSettings & { id: string }>(SETTINGS_TABLE, stored.id, allowed);
  return stripSecrets((next as UserSettings) ?? stored);
}

export function setSecret(userId: string, kind: Secret['kind'], ref: string, value: string): void {
  const existing = findOne<Secret>('secrets', (row) => row.userId === userId && row.kind === kind && row.ref === ref);
  if (!value) {
    if (existing) remove('secrets', (row) => row.id === existing.id);
    return;
  }
  const cipher = encrypt(value);
  if (existing) {
    update<Secret>('secrets', existing.id, { cipher, updatedAt: now() });
    return;
  }
  insert('secrets', { id: newId('sec'), userId, kind, ref, cipher, updatedAt: now() });
}

export function getSecret(userId: string, kind: Secret['kind'], ref: string): string {
  const row = findOne<Secret>('secrets', (s) => s.userId === userId && s.kind === kind && s.ref === ref);
  return row ? decrypt(row.cipher) : '';
}

export function hasSecret(userId: string, kind: Secret['kind'], ref: string): boolean {
  return Boolean(findOne<Secret>('secrets', (s) => s.userId === userId && s.kind === kind && s.ref === ref));
}

/** Removes a stored credential (used when disconnecting GitHub or the bridge). */
export function deleteSecret(userId: string, kind: Secret['kind'], ref: string): void {
  setSecret(userId, kind, ref, '');
}

export type ProviderPurpose = 'text' | 'vision' | 'image';
export type ProviderStatus = 'connected' | 'missing_key' | 'missing' | 'disabled' | 'no_capability';

export interface ProviderReadiness {
  status: ProviderStatus;
  ready: boolean;
  reason: string;
}

function hasCredentials(provider: ProviderConfig): boolean {
  return Boolean(provider.hasKey || (provider.apiKey ?? '').trim());
}

/**
 * Single source of truth for "can this provider actually run this kind of request?".
 * A provider is never reported ready unless it has a model for the purpose AND, when the
 * endpoint requires one, a stored API key.
 */
export function providerReadiness(provider: ProviderConfig, purpose: ProviderPurpose = 'text'): ProviderReadiness {
  const label = providerLabel(provider);
  if (!provider.enabled) {
    return { status: 'disabled', ready: false, reason: `${label} is disabled. Enable it in Settings → AI Providers.` };
  }
  const model =
    purpose === 'image' ? provider.imageModel : purpose === 'vision' ? provider.visionModel : provider.model;
  if (!model) {
    const what = purpose === 'image' ? 'an image model' : purpose === 'vision' ? 'a vision model' : 'a text model';
    return {
      status: 'no_capability',
      ready: false,
      reason: `${label} has no ${what} selected. Set it in Settings → AI Providers.`,
    };
  }
  if (needsApiKey(provider) && !hasCredentials(provider)) {
    return {
      status: 'missing_key',
      ready: false,
      reason: `${label} has no API key saved. Open Settings → AI Providers, paste your key, press Save, then Test Connection.`,
    };
  }
  return { status: 'connected', ready: true, reason: '' };
}

export function listProviders(userId: string): (ProviderConfig & ProviderReadiness)[] {
  return find<ProviderConfig>('providers', (row) => row.userId === userId).map((row) => {
    const withSecret = { ...row, hasKey: hasSecret(userId, 'provider', row.id), apiKey: undefined };
    const readiness = providerReadiness(withSecret, 'text');
    return { ...withSecret, ...readiness };
  });
}

export function resolveProvider(userId: string, providerId: string): ProviderConfig | null {
  const row = findOne<ProviderConfig>('providers', (p) => p.id === providerId && p.userId === userId);
  if (!row) return null;
  return { ...row, apiKey: getSecret(userId, 'provider', row.id) };
}

export function resolveActiveProvider(userId: string, purpose: ProviderPurpose = 'text'): ProviderConfig | null {
  return resolveForPurpose(userId, purpose).provider;
}

/**
 * Resolves the provider for a purpose without ever silently switching to a provider the
 * user did not choose: if an explicit provider is selected but unusable, the reason is
 * returned instead of quietly falling back to something else.
 */
export function resolveForPurpose(
  userId: string,
  purpose: ProviderPurpose = 'text',
): { provider: ProviderConfig | null; reason: string } {
  const settings = getSettings(userId);
  const preferred =
    purpose === 'vision'
      ? settings.visionProviderId
      : purpose === 'image'
        ? settings.imageProviderId
        : settings.activeProviderId;

  if (preferred) {
    const resolved = resolveProvider(userId, preferred);
    if (resolved) {
      const readiness = providerReadiness({ ...resolved, hasKey: hasCredentials(resolved) }, purpose);
      if (readiness.ready) return { provider: resolved, reason: '' };
      return { provider: null, reason: readiness.reason };
    }
  }

  const candidates = find<ProviderConfig>('providers', (p) => p.userId === userId && p.enabled);
  for (const candidate of candidates) {
    const resolved = resolveProvider(userId, candidate.id);
    if (!resolved) continue;
    const readiness = providerReadiness({ ...resolved, hasKey: hasCredentials(resolved) }, purpose);
    if (readiness.ready) return { provider: resolved, reason: '' };
  }

  const reason =
    purpose === 'image'
      ? 'No image provider is ready. Add an OpenAI-compatible provider with an image model in Settings → AI Providers.'
      : purpose === 'vision'
        ? 'No vision-capable provider is ready. Configure a vision model (for example gpt-4.1 or claude-sonnet-4-5) in Settings → AI Providers.'
        : 'No AI provider is ready. Add a provider and its API key in Settings → AI Providers.';
  return { provider: null, reason };
}

export function saveProvider(
  userId: string,
  input: Partial<ProviderConfig> & { apiKey?: string; providerId: string; kind: ProviderConfig['kind'] },
): ProviderConfig {
  const existing = input.id
    ? findOne<ProviderConfig>('providers', (p) => p.id === input.id && p.userId === userId)
    : findOne<ProviderConfig>('providers', (p) => p.userId === userId && p.providerId === input.providerId);
  const payload = {
    providerId: input.providerId,
    label: input.label || input.providerId,
    kind: input.kind,
    baseUrl: input.baseUrl || '',
    model: input.model || '',
    visionModel: input.visionModel || input.model || '',
    imageModel: input.imageModel || '',
    enabled: input.enabled ?? true,
  };
  let saved: ProviderConfig;
  if (existing) {
    saved = update<ProviderConfig>('providers', existing.id, { ...payload, updatedAt: now() }) as ProviderConfig;
  } else {
    saved = insert<ProviderConfig>('providers', {
      id: newId('prv'),
      userId,
      ...payload,
      createdAt: now(),
      updatedAt: now(),
    });
  }
  if (typeof input.apiKey === 'string' && input.apiKey.length > 0) {
    setSecret(userId, 'provider', saved.id, input.apiKey);
  }
  const settings = getSettings(userId);
  const patch: Record<string, string> = {};
  if (!settings.activeProviderId && payload.model) patch.activeProviderId = saved.id;
  if (!settings.visionProviderId && payload.visionModel) patch.visionProviderId = saved.id;
  if (!settings.imageProviderId && payload.imageModel) patch.imageProviderId = saved.id;
  if (Object.keys(patch).length) saveSettings(userId, patch);
  return { ...saved, hasKey: hasSecret(userId, 'provider', saved.id) };
}

export function deleteProvider(userId: string, providerId: string): void {
  remove<ProviderConfig>('providers', (p) => p.id === providerId && p.userId === userId);
  setSecret(userId, 'provider', providerId, '');
  const settings = getSettings(userId);
  if (settings.activeProviderId === providerId) saveSettings(userId, { activeProviderId: null });
  if (settings.visionProviderId === providerId) saveSettings(userId, { visionProviderId: null });
  if (settings.imageProviderId === providerId) saveSettings(userId, { imageProviderId: null });
}

export const PROVIDER_TEMPLATES = [
  {
    providerId: 'openai',
    label: 'OpenAI',
    kind: 'openai' as const,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4.1',
    visionModel: 'gpt-4.1',
    imageModel: 'gpt-image-1',
    notes: 'Full tool calling, vision and image generation.',
  },
  {
    providerId: 'anthropic',
    label: 'Anthropic',
    kind: 'anthropic' as const,
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-sonnet-4-5',
    visionModel: 'claude-sonnet-4-5',
    imageModel: '',
    notes: 'Excellent Luau reasoning and screenshot understanding. No image generation.',
  },
  {
    providerId: 'ollama',
    label: 'Ollama (local, offline)',
    kind: 'ollama' as const,
    baseUrl: 'http://127.0.0.1:11434',
    model: 'qwen2.5-coder:14b',
    visionModel: 'llava:13b',
    imageModel: '',
    notes: 'Runs fully offline on your machine. Tool calling depends on the model.',
  },
  {
    providerId: 'groq',
    label: 'Groq (OpenAI-compatible)',
    kind: 'openai' as const,
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    visionModel: '',
    imageModel: '',
    notes: 'Fast OpenAI-compatible endpoint.',
  },
  {
    providerId: 'openrouter',
    label: 'OpenRouter (OpenAI-compatible)',
    kind: 'openai' as const,
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'anthropic/claude-sonnet-4.5',
    visionModel: 'anthropic/claude-sonnet-4.5',
    imageModel: '',
    notes: 'One key for many models.',
  },
  {
    providerId: 'lmstudio',
    label: 'LM Studio (local, OpenAI-compatible)',
    kind: 'openai' as const,
    baseUrl: 'http://127.0.0.1:1234/v1',
    model: 'local-model',
    visionModel: '',
    imageModel: '',
    notes: 'Offline local inference with an OpenAI-compatible server.',
  },
];
