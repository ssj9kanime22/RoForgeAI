import { HttpError } from './auth';
import { getSettings, getSecret } from './settings';

/**
 * Client for the local RoForge Bridge (bridge/index.mjs), which owns the Roblox
 * Studio MCP process. The bridge runs on the user's machine, binds to loopback
 * and requires a bearer token, so Studio control is never exposed publicly.
 */

export interface BridgeTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

const DEFAULT_TIMEOUT = 25_000;

export function bridgeConfig(userId: string): { url: string; token: string } | null {
  const settings = getSettings(userId);
  const url = (settings.bridgeUrl || '').trim().replace(/\/+$/, '');
  const token = getSecret(userId, 'bridge', 'bridge');
  if (!url) return null;
  return { url, token };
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
      `Cannot reach the RoForge Bridge at ${url}. Start it with "npm run bridge" on the machine running Roblox Studio. (${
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
    const message =
      (json as { error?: string })?.error ?? `Bridge returned HTTP ${response.status}`;
    throw new HttpError(message, response.status === 401 ? 401 : 502);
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
}

export async function bridgeHealth(userId: string): Promise<BridgeHealth> {
  const config = bridgeConfig(userId);
  if (!config) throw new HttpError('No bridge URL configured. Open Roblox Studio Connection → Bridge settings.', 422);
  const raw = await request<{
    ok?: boolean;
    studio?: { connected?: boolean; instances?: string[]; name?: string };
    mcp?: { status?: string; error?: string | null; serverInfo?: { name?: string } | null; toolCount?: number };
    tools?: number;
  }>(config.url, config.token, '/health');
  const status = raw.mcp?.status ?? (raw.ok ? 'connected' : 'offline');
  return {
    connected: Boolean(raw.ok) && status === 'connected',
    status,
    error: raw.mcp?.error ?? (raw.ok ? undefined : `Roblox Studio MCP server is ${status}`),
    server: raw.mcp?.serverInfo?.name,
    tools: raw.mcp?.toolCount ?? raw.tools ?? 0,
    studioName: raw.studio?.name ?? raw.studio?.instances?.[0],
  };
}

export async function bridgeTools(userId: string): Promise<BridgeTool[]> {
  const config = bridgeConfig(userId);
  if (!config) throw new HttpError('No bridge URL configured', 422);
  const result = await request<{ tools: BridgeTool[] }>(config.url, config.token, '/tools');
  return result.tools ?? [];
}

export async function bridgeCallTool(
  userId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<{ ok: boolean; result?: unknown; error?: string }> {
  const config = bridgeConfig(userId);
  if (!config) throw new HttpError('No bridge URL configured', 422);
  return request(config.url, config.token, '/call', {
    method: 'POST',
    body: JSON.stringify({ name, arguments: args }),
  });
}

const DANGEROUS = /(delete|destroy|remove|clear|wipe|publish|upload|shutdown|close|insert|execute|run_|runscript|eval)/i;

export function isDangerousStudioTool(name: string, description = ''): boolean {
  return DANGEROUS.test(name) || /delet|destroy|publish|upload/i.test(description);
}
