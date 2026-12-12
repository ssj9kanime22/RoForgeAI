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

export async function bridgeHealth(userId: string) {
  const config = bridgeConfig(userId);
  if (!config) throw new HttpError('No bridge URL configured. Open Roblox Studio Connection → Bridge settings.', 422);
  return request<{
    ok: boolean;
    studio?: { connected: boolean; instances?: string[]; message?: string };
    mcp?: { command?: string; running: boolean };
    tools?: number;
  }>(config.url, config.token, '/health');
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
