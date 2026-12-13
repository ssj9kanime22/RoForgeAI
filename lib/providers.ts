import type { ChatImage, NormalizedMessage, ProviderConfig, ToolDef } from './types';

export class ProviderError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

export interface CompleteResult {
  text: string;
  toolCalls: { id: string; name: string; args: Record<string, unknown> }[];
  usage?: { input?: number; output?: number };
  model?: string;
}

export interface CompleteOptions {
  system: string;
  messages: NormalizedMessage[];
  tools?: ToolDef[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

const TIMEOUT_MS = 180_000;

function trimBase(url: string) {
  return (url || '').trim().replace(/\/+$/, '');
}

/**
 * Whether this provider cannot work without a stored credential. Local runtimes
 * (Ollama, LM Studio and OpenAI-compatible servers on loopback) are keyless by design.
 */
export function needsApiKey(config: Pick<ProviderConfig, 'kind' | 'baseUrl'>): boolean {
  if (config.kind === 'ollama') return false;
  if (config.kind === 'anthropic') return true;
  return !/localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|host\.docker\.internal/i.test(config.baseUrl || '');
}

export function providerLabel(config: Pick<ProviderConfig, 'label' | 'providerId'>): string {
  return config.label || config.providerId || 'This provider';
}

/**
 * Refuses to make a network request that is guaranteed to fail, so the user gets a
 * configuration message instead of a raw 401 from the provider.
 */
function assertCredentials(config: ProviderConfig) {
  if (needsApiKey(config) && !(config.apiKey ?? '').trim()) {
    throw new ProviderError(
      `${providerLabel(config)} is not connected: no API key is saved. Open Settings → AI Providers, paste your key and press Save, then run Test Connection.`,
      428,
    );
  }
}

function statusHint(status: number): string {
  if (status === 401) return ' — the API key was missing or rejected. Re-enter it in Settings → AI Providers.';
  if (status === 403) return ' — this key is not permitted to use that model or endpoint.';
  if (status === 404) return ' — the endpoint or model was not found. Check the base URL and model name.';
  if (status === 413) return ' — the request or images were too large for this provider.';
  if (status === 429) return ' — rate limited or the provider account is out of credits.';
  if (status >= 500) return ' — the provider reported a server error; retry shortly.';
  return '';
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'network error';
    if (/abort|timeout/i.test(message)) {
      throw new ProviderError('The AI provider did not answer in time. Retry, or pick a faster model.', 504);
    }
    throw new ProviderError(`Could not reach the AI provider (${message}). Check the base URL and your connection.`);
  }
  const text = await response.text();
  if (!response.ok) {
    let detail = text.slice(0, 600);
    try {
      const parsed = JSON.parse(text);
      detail = parsed?.error?.message ?? parsed?.message ?? detail;
    } catch {
      /* keep raw text */
    }
    throw new ProviderError(`Provider responded ${response.status}: ${detail}${statusHint(response.status)}`, response.status);
  }
  try {
    return JSON.parse(text) as Record<string, any>;
  } catch {
    throw new ProviderError('Provider returned a non-JSON response');
  }
}

async function get(url: string, headers: Record<string, string>) {
  let response: Response;
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'network error';
    throw new ProviderError(`Could not reach the AI provider (${message}).`);
  }
  const text = await response.text();
  if (!response.ok) {
    throw new ProviderError(`Provider responded ${response.status}: ${text.slice(0, 400)}`, response.status);
  }
  return JSON.parse(text) as Record<string, any>;
}

function dataUrl(image: ChatImage) {
  return `data:${image.mime};base64,${image.data}`;
}

function openAiMessages(system: string, messages: NormalizedMessage[]) {
  const converted: Record<string, unknown>[] = [{ role: 'system', content: system }];
  for (const message of messages) {
    if (message.role === 'tool') {
      converted.push({ role: 'tool', tool_call_id: message.toolCallId, content: message.content });
      continue;
    }
    if (message.role === 'assistant') {
      converted.push({
        role: 'assistant',
        content: message.content || null,
        ...(message.toolCalls && message.toolCalls.length
          ? {
              tool_calls: message.toolCalls.map((call) => ({
                id: call.id,
                type: 'function',
                function: { name: call.name, arguments: JSON.stringify(call.args ?? {}) },
              })),
            }
          : {}),
      });
      continue;
    }
    const parts: Record<string, unknown>[] = [];
    if (message.content) parts.push({ type: 'text', text: message.content });
    for (const image of message.images ?? []) {
      parts.push({ type: 'image_url', image_url: { url: dataUrl(image) } });
    }
    converted.push({ role: 'user', content: parts.length ? parts : message.content });
  }
  return converted;
}

type AnthropicBlock = Record<string, unknown>;

function anthropicMessages(messages: NormalizedMessage[]) {
  const converted: { role: 'user' | 'assistant'; content: AnthropicBlock[] }[] = [];
  const push = (role: 'user' | 'assistant', blocks: AnthropicBlock[]) => {
    if (!blocks.length) return;
    const last = converted[converted.length - 1];
    if (last && last.role === role) last.content.push(...blocks);
    else converted.push({ role, content: blocks });
  };
  for (const message of messages) {
    if (message.role === 'tool') {
      push('user', [
        { type: 'tool_result', tool_use_id: message.toolCallId, content: message.content || '(no output)' },
      ]);
      continue;
    }
    if (message.role === 'assistant') {
      const blocks: AnthropicBlock[] = [];
      if (message.content) blocks.push({ type: 'text', text: message.content });
      for (const call of message.toolCalls ?? []) {
        blocks.push({ type: 'tool_use', id: call.id, name: call.name, input: call.args ?? {} });
      }
      push('assistant', blocks);
      continue;
    }
    const blocks: AnthropicBlock[] = [];
    for (const image of message.images ?? []) {
      blocks.push({
        type: 'image',
        source: { type: 'base64', media_type: image.mime, data: image.data },
      });
    }
    if (message.content) blocks.push({ type: 'text', text: message.content });
    push('user', blocks);
  }
  return converted;
}

function anthropicUrl(baseUrl: string) {
  const base = trimBase(baseUrl) || 'https://api.anthropic.com';
  return base.endsWith('/v1') ? `${base}/messages` : `${base}/v1/messages`;
}

export async function complete(config: ProviderConfig, options: CompleteOptions): Promise<CompleteResult> {
  assertCredentials(config);
  const model = options.model || config.model;
  if (!model) throw new ProviderError('No model selected for this provider. Open Settings → AI Providers.', 422);

  if (config.kind === 'anthropic') {
    const body: Record<string, unknown> = {
      model,
      max_tokens: options.maxTokens ?? 8192,
      system: options.system,
      messages: anthropicMessages(options.messages),
      temperature: options.temperature ?? 0.3,
    };
    if (options.tools?.length) {
      body.tools = options.tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters,
      }));
    }
    const json = await post(
      anthropicUrl(config.baseUrl),
      {
        'x-api-key': config.apiKey ?? '',
        'anthropic-version': '2023-06-01',
      },
      body,
    );
    let text = '';
    const toolCalls: CompleteResult['toolCalls'] = [];
    for (const block of (json.content ?? []) as AnthropicBlock[]) {
      if (block.type === 'text') text += String(block.text ?? '');
      if (block.type === 'tool_use') {
        toolCalls.push({
          id: String(block.id ?? `call_${toolCalls.length}`),
          name: String(block.name ?? ''),
          args: (block.input as Record<string, unknown>) ?? {},
        });
      }
    }
    return {
      text: text.trim(),
      toolCalls,
      model,
      usage: { input: json.usage?.input_tokens, output: json.usage?.output_tokens },
    };
  }

  if (config.kind === 'ollama') {
    const base = trimBase(config.baseUrl) || 'http://127.0.0.1:11434';
    const messages = [
      { role: 'system', content: options.system },
      ...options.messages.map((message) => ({
        role: message.role === 'tool' ? 'tool' : message.role,
        content: message.content,
        ...(message.images?.length ? { images: message.images.map((image) => image.data) } : {}),
        ...(message.toolCalls?.length
          ? {
              tool_calls: message.toolCalls.map((call) => ({
                function: { name: call.name, arguments: call.args },
              })),
            }
          : {}),
      })),
    ];
    const body: Record<string, unknown> = {
      model,
      messages,
      stream: false,
      options: { temperature: options.temperature ?? 0.3 },
    };
    if (options.tools?.length) {
      body.tools = options.tools.map((tool) => ({
        type: 'function',
        function: { name: tool.name, description: tool.description, parameters: tool.parameters },
      }));
    }
    const json = await post(`${base}/api/chat`, {}, body);
    const message = json.message ?? {};
    const toolCalls = ((message.tool_calls ?? []) as any[]).map((call, index) => ({
      id: String(call.id ?? `ollama_${Date.now()}_${index}`),
      name: String(call.function?.name ?? ''),
      args: (call.function?.arguments as Record<string, unknown>) ?? {},
    }));
    return {
      text: String(message.content ?? '').trim(),
      toolCalls,
      model,
      usage: { input: json.prompt_eval_count, output: json.eval_count },
    };
  }

  // OpenAI-compatible (OpenAI, Groq, OpenRouter, Together, LM Studio, vLLM...)
  const base = trimBase(config.baseUrl) || 'https://api.openai.com/v1';
  const body: Record<string, unknown> = {
    model,
    messages: openAiMessages(options.system, options.messages),
    temperature: options.temperature ?? 0.3,
    max_tokens: options.maxTokens ?? 8192,
  };
  if (options.tools?.length) {
    body.tools = options.tools.map((tool) => ({
      type: 'function',
      function: { name: tool.name, description: tool.description, parameters: tool.parameters },
    }));
    body.tool_choice = 'auto';
  }
  const json = await post(`${base}/chat/completions`, { authorization: `Bearer ${config.apiKey ?? ''}` }, body);
  const choice = (json.choices ?? [])[0] ?? {};
  const message = choice.message ?? {};
  const content = message.content;
  const text = typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content.map((part: any) => (typeof part === 'string' ? part : part?.text ?? '')).join('')
      : '';
  const toolCalls = ((message.tool_calls ?? []) as any[]).map((call, index) => {
    let args: Record<string, unknown> = {};
    try {
      args = typeof call.function?.arguments === 'string'
        ? JSON.parse(call.function.arguments || '{}')
        : call.function?.arguments ?? {};
    } catch {
      args = { _raw: call.function?.arguments };
    }
    return { id: String(call.id ?? `call_${index}`), name: String(call.function?.name ?? ''), args };
  });
  return {
    text: text.trim(),
    toolCalls,
    model,
    usage: { input: json.usage?.prompt_tokens, output: json.usage?.completion_tokens },
  };
}

export async function listModels(config: ProviderConfig): Promise<string[]> {
  assertCredentials(config);
  if (config.kind === 'ollama') {
    const base = trimBase(config.baseUrl) || 'http://127.0.0.1:11434';
    const json = await get(`${base}/api/tags`, {});
    return ((json.models ?? []) as any[]).map((model) => String(model.name)).sort();
  }
  if (config.kind === 'anthropic') {
    const base = trimBase(config.baseUrl) || 'https://api.anthropic.com';
    const url = base.endsWith('/v1') ? `${base}/models` : `${base}/v1/models`;
    const json = await get(url, { 'x-api-key': config.apiKey ?? '', 'anthropic-version': '2023-06-01' });
    return ((json.data ?? []) as any[]).map((model) => String(model.id));
  }
  const base = trimBase(config.baseUrl) || 'https://api.openai.com/v1';
  const json = await get(`${base}/models`, { authorization: `Bearer ${config.apiKey ?? ''}` });
  return ((json.data ?? []) as any[]).map((model) => String(model.id)).sort();
}

export async function generateImage(
  config: ProviderConfig,
  input: { prompt: string; size?: string; model?: string; images?: ChatImage[] },
): Promise<{ dataUrl: string; model: string }> {
  if (config.kind !== 'openai') {
    throw new ProviderError(
      'Image generation needs an OpenAI-compatible images endpoint. Configure one in Settings → AI Providers (Anthropic and Ollama do not expose image generation).',
      422,
    );
  }
  assertCredentials(config);
  const base = trimBase(config.baseUrl) || 'https://api.openai.com/v1';
  const model = input.model || config.imageModel || 'gpt-image-1';
  const references = (input.images ?? []).slice(0, 8);

  // With reference images we must use /images/edits so the model actually sees them
  // instead of generating from the prompt alone.
  let json: Record<string, any>;
  if (references.length) {
    const form = new FormData();
    form.append('model', model);
    form.append('prompt', input.prompt);
    form.append('size', input.size || '1024x1024');
    form.append('n', '1');
    references.forEach((image, index) => {
      const bytes = Buffer.from(image.data, 'base64');
      const extension = (image.mime.split('/')[1] || 'png').replace('jpeg', 'jpg');
      form.append(references.length > 1 ? 'image[]' : 'image', new Blob([bytes], { type: image.mime }), `reference-${index + 1}.${extension}`);
    });
    let response: Response;
    try {
      response = await fetch(`${base}/images/edits`, {
        method: 'POST',
        headers: { authorization: `Bearer ${config.apiKey ?? ''}` },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'network error';
      throw new ProviderError(`Could not reach the image endpoint (${message}).`);
    }
    const text = await response.text();
    if (!response.ok) {
      let detail = text.slice(0, 500);
      try {
        const parsed = JSON.parse(text);
        detail = parsed?.error?.message ?? parsed?.message ?? detail;
      } catch {
        /* keep raw */
      }
      throw new ProviderError(`Provider responded ${response.status}: ${detail}${statusHint(response.status)}`, response.status);
    }
    try {
      json = JSON.parse(text) as Record<string, any>;
    } catch {
      throw new ProviderError('The image endpoint returned a non-JSON response');
    }
  } else {
    json = await post(
      `${base}/images/generations`,
      { authorization: `Bearer ${config.apiKey ?? ''}` },
      { model, prompt: input.prompt, size: input.size || '1024x1024', n: 1 },
    );
  }

  const first = (json.data ?? [])[0];
  if (first?.b64_json) return { dataUrl: `data:image/png;base64,${first.b64_json}`, model };
  if (first?.url) return { dataUrl: String(first.url), model };
  throw new ProviderError('The provider returned no image data');
}

export async function testProvider(
  config: ProviderConfig,
): Promise<{ ok: boolean; models?: string[]; error?: string; code?: 'missing_key' | 'auth' | 'endpoint' | 'network' | 'rate_limit' | 'unknown' }> {
  if (needsApiKey(config) && !(config.apiKey ?? '').trim()) {
    return {
      ok: false,
      code: 'missing_key',
      error: `${providerLabel(config)} has no API key saved. Paste your key below and save before testing.`,
    };
  }
  try {
    const models = await listModels(config);
    return { ok: true, models };
  } catch (error) {
    const status = error instanceof ProviderError ? error.status : 0;
    const code =
      status === 401 || status === 403
        ? 'auth'
        : status === 404
          ? 'endpoint'
          : status === 429
            ? 'rate_limit'
            : status === 0 || status >= 500
              ? 'network'
              : 'unknown';
    return { ok: false, code, error: error instanceof Error ? error.message : 'Unknown provider error' };
  }
}
