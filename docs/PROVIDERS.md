# AI providers

RoForge is not tied to one AI vendor. A provider is a row with a base URL, a protocol kind
(`openai` | `anthropic` | `ollama`), a key and three model slots.

## Adding a provider

**Settings → AI providers → Add provider**, or pick a template:

| Template | Kind | Notes |
| --- | --- | --- |
| OpenAI | openai | `https://api.openai.com/v1`, vision + image models |
| Anthropic | anthropic | Messages API, vision supported |
| OpenRouter | openai | One key for many models |
| Groq / Together / Fireworks / DeepSeek | openai | OpenAI-compatible |
| Ollama (local) | ollama | `http://127.0.0.1:11434`, no key needed |
| LM Studio / vLLM / llama.cpp | openai | Any OpenAI-compatible server |
| Custom | openai | Any base URL + key |

Press **Test** after saving. The result is a real request to the provider's model list or a 1-token
completion — a failure is shown with the provider's message, not a generic error.

## Model slots

- **Text model** — used by the assistant, agent, studios and skills.
- **Vision model** — used when images are attached. If the active provider has no vision model, the
  UI says images cannot be read instead of silently dropping them.
- **Image model** — used by Thumbnail/Image Studio (`/images/generations` on OpenAI-compatible
  providers). Ollama has no image endpoint, so generation is disabled there with an explanation.

The header shows capability chips (`text`, `vision`, `image`) computed from the configured slots, so
you always know what will actually work.

## Fallback

`activeProviderId` is the default. If a request fails with an auth/quota error and a fallback provider
is configured, RoForge retries once with the fallback and reports which provider answered. Usage is
never described as unlimited or free: the provider's own error and billing state are surfaced.

## Local / offline AI

Run Ollama and add it as a provider with base URL `http://127.0.0.1:11434` and a local model such as
`qwen2.5-coder` or `llama3.1`. In the desktop app this keeps the assistant working with no internet.
Cloud-only features (image generation, cloud vision) are clearly marked as unavailable offline.

## Keys and privacy

- Keys are encrypted with AES-256-GCM and stored server-side (`secrets` table).
- The browser never receives a key: `GET /api/providers` returns `hasKey: true/false` only.
- Logs redact keys; requests are proxied through the server so a key is never embedded in client code.
- Removing a provider deletes its key. Removing a key from the environment requires no code change.

## Cost control

`maxImages` (default 50) and `maxFileSizeMb` (default 8) in Settings bound upload size per task.
Long agent work is chunked into task steps so you can cancel between steps instead of paying for a
runaway loop.
