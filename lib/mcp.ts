import { HttpError } from './auth';
import { getSecret, getSettings, hasSecret } from './settings';

/**
 * Client for the local RoForge Bridge (bridge/index.mjs), which owns the Roblox
 * Studio MCP process. The bridge runs on the user's machine, binds to loopback
 * and requires a bearer token, so Studio control is never exposed publicly.
 */

export interface BridgeTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  dangerous?: boolean;
}

const DEFAULT_TIMEOUT = 30_000;

/**
 * The bridge URL and token are stored as encrypted secrets. `settings.bridgeUrl`
 * is kept in sync as a non-secret hint, so a token-less local bridge still resolves.
 */
export function bridgeConfig(userId: string): { url: string; token: string } | null {
  const settings = getSettings(userId);
  const storedUrl = getSecret(userId, 'bridge', 'url').trim();
  const url = (storedUrl || settings.bridgeUrl || '').trim().replace(/\/+$/, '');
  if (!url) return null;
  // `token` is the current ref; `bridge` is the legacy ref written by older builds.
  const token = getSecret(userId, 'bridge', 'token') || getSecret(userId, 'bridge', 'bridge');
  return { url, token };
}

export function bridgeConfigured(userId: string): boolean {
  const config = bridgeConfig(userId);
  return Boolean(config && (config.token || hasSecret(userId, 'bridge', 'token')));
}

async function request<T>(url: string, token: string, path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${url}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT),
      cache: 'no-store',
    });
  } catch (error) {
    throw new HttpError(
      `Cannot reach the RoForge Bridge at ${url}. Start it with "npm run bridge" on the machine running Roblox Studio, and check the URL and token. (${
        error instanceof Error ? error.message : 'network error'
      })`,
      502,
    );
  }
  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!response.ok) {
    const message = (json as { error?: string })?.error ?? `Bridge returned HTTP ${response.status}`;
    // Keep the bridge's own semantics: 401 bad token, 428 approval required, 409 busy.
    const status = [400, 401, 403, 404, 409, 422, 428].includes(response.status) ? response.status : 502;
    throw new HttpError(message, status);
  }
  return json as T;
}

export interface BridgeHealth {
  connected: boolean;
  status: string;
  error?: string;
  server?: string;
  tools: number;
  studioName?: string;
  instances?: string[];
  command?: string;
}

export async function bridgeHealth(userId: string): Promise<BridgeHealth> {
  const config = bridgeConfig(userId);
  if (!config) {
    throw new HttpError(
      'No bridge URL configured. Start the bridge with "npm run bridge" and paste its URL and token in Roblox Studio Connection.',
      422,
    );
  }
  const raw = await request<{
    ok?: boolean;
    studio?: { connected?: boolean; instances?: string[]; name?: string };
    mcp?: {
      status?: string;
      error?: string | null;
      serverInfo?: { name?: string; version?: string } | null;
      toolCount?: number;
      command?: string;
    };
    tools?: number;
  }>(config.url, config.token, '/health');

  const status = raw.mcp?.status ?? (raw.ok ? 'connected' : 'offline');
  return {
    connected: Boolean(raw.ok) && status === 'connected',
    status,
    error:
      raw.mcp?.error ??
      (status === 'connected'
        ? undefined
        : `Roblox Studio MCP server is ${status}. Open Roblox Studio with the Studio MCP plugin enabled, then press Reconnect.`),
    server: raw.mcp?.serverInfo?.name,
    command: raw.mcp?.command,
    tools: raw.mcp?.toolCount ?? raw.tools ?? 0,
    studioName: raw.studio?.name ?? raw.studio?.instances?.[0],
    instances: raw.studio?.instances ?? [],
  };
}

export async function bridgeTools(userId: string): Promise<BridgeTool[]> {
  const config = bridgeConfig(userId);
  if (!config) throw new HttpError('No bridge URL configured', 422);
  const result = await request<{ tools: BridgeTool[] }>(config.url, config.token, '/tools');
  return (result.tools ?? []).map((tool) => ({
    ...tool,
    dangerous: isDangerousStudioTool(tool.name, tool.description),
  }));
}

export async function bridgeCallTool(
  userId: string,
  name: string,
  args: Record<string, unknown>,
  options: { approve?: boolean } = {},
): Promise<{ ok: boolean; result?: unknown; error?: string }> {
  const config = bridgeConfig(userId);
  if (!config) throw new HttpError('No bridge URL configured', 422);
  return request(config.url, config.token, '/call', {
    method: 'POST',
    body: JSON.stringify({ name, arguments: args, confirm: options.approve === true }),
  });
}

/** Restarts the local MCP process and re-discovers its tools (used after Studio restarts). */
export async function bridgeReconnect(userId: string): Promise<{ ok: boolean; status?: string; tools?: number; error?: string }> {
  const config = bridgeConfig(userId);
  if (!config) throw new HttpError('No bridge URL configured', 422);
  return request(config.url, config.token, '/reconnect', { method: 'POST', body: '{}' });
}

const DANGEROUS =
  /(delete|destroy|remove|clear|wipe|publish|upload|shutdown|close|insert|execute|run_|runscript|eval|overwrite|rename|move)/i;

export function isDangerousStudioTool(name: string, description = ''): boolean {
  return DANGEROUS.test(name) || /delet|destroy|publish|upload|overwrite/i.test(description);
}
