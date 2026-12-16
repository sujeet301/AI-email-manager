# AI provider configuration

Configured in `.env`; keys are only ever read from environment variables.

| Variable | Default | Purpose |
|---|---|---|
| `AI_PROVIDER` | `gemini` | Default provider (`gemini` or `openai`) |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | – / `gemini-2.0-flash` | Gemini (primary) |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | – / `gpt-4o-mini` | OpenAI (optional) |
| `AI_MAX_INPUT_CHARS` | `4000` | Max characters of email text per prompt |
| `AI_MAX_OUTPUT_TOKENS` | `600` | Default output cap (most calls set their own lower cap) |

Model names are configuration, not code. Providers retire models over time, so check the provider's current model list and update the variable if a call fails with "model not found".

**Selection order** (`services/ai/provider.js`): the user's `aiProvider` setting → `AI_PROVIDER` → whichever key is configured. If no key exists the API returns `503`.

**Token and cost controls**
- Prompts use a compact excerpt: quoted replies and signatures are dropped, whitespace collapsed, and long text is cut to head + tail within `AI_MAX_INPUT_CHARS`.
- Output caps per call: classification 300, summaries 700–800, replies 300 (short) / 600 (detailed), daily digest 250.
- Classification is stored and reused; it runs again only with `force: true`. Email summaries are cached on the email (keyed by a content hash), thread summaries and explanations in a 10-minute in-process cache.
- Expensive work runs in BullMQ jobs (30 jobs/minute worker limit); AI endpoints are limited to 20 requests/minute per user.

**Output safety**
- Every response is parsed as JSON and validated with zod (enums, ranges, string lengths, HTML stripped). One repair retry, then `502`; invalid output is never stored.
- Email text is wrapped in `<email>`/`<thread>` tags with any look-alike tags removed, and the system prompt tells the model to treat it as untrusted data. This reduces prompt-injection risk but cannot eliminate it, which is why AI output only ever produces *drafts and labels*, and sending needs an explicit `confirm: true` request from the user.

**What leaves your server:** sender, subject, date and a trimmed body excerpt of emails you classify, summarise or reply to; the daily digest sends only stored classification summaries and subjects. Review your provider's data-use terms before connecting a real mailbox.
