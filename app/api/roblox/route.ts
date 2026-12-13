import {
  bridgeCallTool,
  bridgeConfig,
  bridgeHealth,
  bridgeReconnect,
  bridgeTools,
  isDangerousStudioTool,
} from '@/lib/mcp';
import { deleteSecret, getSettings, hasSecret, saveSettings, setSecret } from '@/lib/settings';
import { fail, ok, readJson, route } from '@/lib/http';

export const GET = route(async (user, request) => {
  const url = new URL(request.url);
  const action = url.searchParams.get('action') ?? 'health';
  const config = bridgeConfig(user.id);
  const settings = getSettings(user.id);

  if (action === 'config') {
    return ok({
      configured: Boolean(config),
      url: config?.url ?? '',
      autoApprove: settings.autoApproveStudio,
      hasToken: hasSecret(user.id, 'bridge', 'token') || hasSecret(user.id, 'bridge', 'bridge'),
    });
  }

  if (!config) {
    return ok({
      configured: false,
      connected: false,
      error:
        'No RoForge Bridge configured. Run `npm run bridge` on the machine with Roblox Studio, then paste the bridge URL and token below.',
      tools: [],
    });
  }

  if (action === 'tools') {
    const health = await bridgeHealth(user.id);
    if (!health.connected) return ok({ configured: true, connected: false, error: health.error, tools: [] });
    const tools = await bridgeTools(user.id);
    return ok({ configured: true, connected: true, server: health.server, studio: health.studioName, tools });
  }

  const health = await bridgeHealth(user.id);
  return ok({ configured: true, ...health });
});

export const POST = route(async (user, request) => {
  const body = await readJson<{
    action?: string;
    url?: string;
    token?: string;
    autoApprove?: boolean;
    name?: string;
    args?: Record<string, unknown>;
    approve?: boolean;
  }>(request);

  if (body.action === 'save') {
    const url = typeof body.url === 'string' ? body.url.trim().replace(/\/+$/, '') : '';
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(url)) {
      return fail('The bridge URL must be a local address such as http://127.0.0.1:4477.', 422);
    }
    setSecret(user.id, 'bridge', 'url', url);
    // Keep the non-secret hint in settings so the UI and health checks agree.
    saveSettings(user.id, { bridgeUrl: url });
    if (token) setSecret(user.id, 'bridge', 'token', token);
    if (typeof body.autoApprove === 'boolean') saveSettings(user.id, { autoApproveStudio: body.autoApprove });
    try {
      const health = await bridgeHealth(user.id);
      return ok({ saved: true, health });
    } catch (error) {
      return ok({
        saved: true,
        health: {
          connected: false,
          status: 'unreachable',
          tools: 0,
          error: error instanceof Error ? error.message : 'Bridge did not answer',
        },
      });
    }
  }

  if (body.action === 'clear') {
    deleteSecret(user.id, 'bridge', 'url');
    deleteSecret(user.id, 'bridge', 'token');
    deleteSecret(user.id, 'bridge', 'bridge');
    return ok({ ok: true });
  }

  if (body.action === 'reconnect') {
    const result = await bridgeReconnect(user.id);
    return ok(result);
  }

  if (body.action === 'call') {
    if (!body.name) return fail('Tool name is required', 422);
    const settings = getSettings(user.id);
    const dangerous = isDangerousStudioTool(body.name);
    const approved = body.approve === true || settings.autoApproveStudio;
    if (dangerous && !approved) {
      return fail(
        `"${body.name}" can modify or delete Studio content. Tick "I approve" (or enable auto-approval in Settings → Roblox Studio) before running it.`,
        403,
      );
    }
    try {
      const result = await bridgeCallTool(user.id, body.name, body.args ?? {}, { approve: approved });
      return ok(result);
    } catch (error) {
      return fail(error instanceof Error ? error.message : 'Studio call failed', 502);
    }
  }

  return fail('Unknown action', 422);
});
