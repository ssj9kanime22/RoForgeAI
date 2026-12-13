import { decrypt, encrypt } from './crypto';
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

export function listProviders(userId: string): ProviderConfig[] {
  return find<ProviderConfig>('providers', (row) => row.userId === userId).map((row) => ({
    ...row,
    hasKey: hasSecret(userId, 'provider', row.id),
    apiKey: undefined,
  }));
}

export function resolveProvider(userId: string, providerId: string): ProviderConfig | null {
  const row = findOne<ProviderConfig>('providers', (p) => p.id === providerId && p.userId === userId);
  if (!row) return null;
  return { ...row, apiKey: getSecret(userId, 'provider', row.id) };
}

export function resolveActiveProvider(
  userId: string,
  purpose: 'text' | 'vision' | 'image' = 'text',
): ProviderConfig | null {
  const settings = getSettings(userId);
  const preferred =
    purpose === 'vision'
      ? settings.visionProviderId
      : purpose === 'image'
        ? settings.imageProviderId
        : settings.activeProviderId;
  if (preferred) {
    const resolved = resolveProvider(userId, preferred);
    if (resolved?.enabled) return resolved;
  }
  const enabled = find<ProviderConfig>('providers', (p) => p.userId === userId && p.enabled);
  for (const candidate of enabled) {
    if (purpose === 'image' && !candidate.imageModel) continue;
    if (purpose === 'vision' && !candidate.visionModel) continue;
    const resolved = resolveProvider(userId, candidate.id);
    if (resolved) return resolved;
  }
  return null;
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
  if (!settings.activeProviderId) saveSettings(userId, { activeProviderId: saved.id });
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
