import { bridgeCallTool, bridgeConfig, bridgeHealth, bridgeTools, isDangerousStudioTool } from '@/lib/mcp';
import { getSettings, saveSettings, setSecret, deleteSecret, hasSecret } from '@/lib/settings';
import { fail, ok, readJson, route } from '@/lib/http';

export const GET = route(async (user, request) => {
  const url = new URL(request.url);
  const action = url.searchParams.get('action') ?? 'health';
  const config = bridgeConfig(user.id);
  if (action === 'config') {
    return ok({
      configured: Boolean(config),
      url: config?.url ?? '',
      autoApprove: getSettings(user.id).autoApproveStudio,
      hasToken: hasSecret(user.id, 'bridge', 'token'),
    });
  }
  if (!config) {
    return ok({
      configured: false,
      connected: false,
      error:
        'No RoForge Bridge configured. Run `npm run bridge` on the machine with Roblox Studio, then paste the bridge URL and token in Settings → Roblox Studio.',
      tools: [],
    });
  }
  if (action === 'tools') {
    const health = await bridgeHealth(user.id);
    if (!health.connected) return ok({ configured: true, connected: false, error: health.error, tools: [] });
    const tools = await bridgeTools(user.id);
    return ok({
      configured: true,
      connected: true,
      server: health.server,
      tools: tools.map((tool) => ({
        ...tool,
        dangerous: isDangerousStudioTool(tool.name, tool.description),
      })),
    });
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
    if (typeof body.url === 'string') setSecret(user.id, 'bridge', 'url', body.url.trim());
    if (typeof body.token === 'string' && body.token.trim()) setSecret(user.id, 'bridge', 'token', body.token.trim());
    if (typeof body.autoApprove === 'boolean') saveSettings(user.id, { autoApproveStudio: body.autoApprove });
    const health = await bridgeHealth(user.id);
    return ok({ saved: true, health });
  }

  if (body.action === 'clear') {
    deleteSecret(user.id, 'bridge', 'url');
    deleteSecret(user.id, 'bridge', 'token');
    return ok({ ok: true });
  }

  if (body.action === 'call') {
    if (!body.name) return fail('Tool name is required', 422);
    const settings = getSettings(user.id);
    const dangerous = isDangerousStudioTool(body.name);
    if (dangerous && !settings.autoApproveStudio && body.approve !== true) {
      return fail(
        `"${body.name}" can modify or delete Studio content. Approve it explicitly, or enable auto-approval in Settings → Roblox Studio.`,
        403,
      );
    }
    const result = await bridgeCallTool(user.id, body.name, body.args ?? {});
    return ok(result);
  }

  return fail('Unknown action', 422);
});
