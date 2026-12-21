# AI Email Automation Agent: Backend (Phase 1)

Node.js / Express / MongoDB backend: JWT + Google OAuth, Gmail integration, AI classification / summaries / reply drafts (Gemini primary, OpenAI optional), automation rules, analytics, notifications and Socket.IO realtime. ES modules, plain JavaScript.

Detailed guides: [Gmail OAuth setup](docs/GMAIL_OAUTH_SETUP.md) · [AI providers](docs/AI_PROVIDERS.md) · [MongoDB schema](docs/SCHEMA.md) · [Test results](docs/TEST_RESULTS.txt) · Swagger UI at `/api/docs` (JSON at `/api/docs/json`).

## Quick start (local)
Requirements: Node 20+ (developed on 22), MongoDB, Redis (or `QUEUE_MODE=inline` for development without Redis).

```bash
cp .env.example .env
# fill in secrets (generators are in .env.example), Google and AI keys
npm install
npm run dev          # API + worker + scheduler in one process on :5000
npm test             # see "Testing"
```
Required: `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (32+ chars), `TOKEN_ENCRYPTION_KEY` (64 hex chars). The server refuses to start if configuration is invalid. Google and AI keys are needed only for those features.

## Feature status
"Tested" means automated tests exercise the real code against a real MongoDB (and real Redis/BullMQ for the queue tests). **Google (OAuth, Gmail API), Gemini and OpenAI were never called**: they are replaced by test doubles, so a first run with your own credentials is the real acceptance test.

| Area | Status |
|---|---|
| Register/login/refresh rotation/logout, protected routes, reuse detection | Tested |
| Google login, Gmail connect/disconnect, encrypted tokens, token refresh persistence | Tested with mocked Google |
| Inbox sync (first list sync + incremental history sync), list with classification join and filters (important, urgent, category, search, sort by priority), detail, thread, search, send, reply/reply-all, read/unread, archive, bulk | Tested with mocked Gmail |
| AI classification, summaries (+ dates/deadlines/actions/open questions), thread summary, explain, reply drafts (generate / edit / regenerate / rewrite / send / delete) | Tested with mocked AI |
| Output validation, invalid-JSON retry, prompt-injection delimiting, caching / no re-classification | Tested |
| Automation rules CRUD, engine, 8 actions, execution logs, dry run, duplicate-run protection, partial failures | Tested |
| Unanswered-email detection, reminders, daily summary, scheduler jobs | Tested |
| BullMQ worker (real Redis): job runs, `jobId` dedupe, no retry on 4xx | Tested (needs `REDIS_SERVER_BIN`, else skipped) |
| Analytics overview/trends, notifications, settings, profile/password, account deletion cascade | Tested |
| Socket.IO auth + per-user delivery of `email:classified`, `draft:ready`, `automation:executed`, `notification:new` | Tested |
| Dockerfile / docker-compose | **Not built or run** (no Docker in the dev sandbox) |
| Nodemailer system e-mails | Not implemented (listed as optional in the spec; nothing needs it yet) |

## Architecture
```
src/
  config/        env validation (zod), db
  models/        10 Mongoose models (see docs/SCHEMA.md)
  routes/ controllers/ validators/   thin HTTP layer, zod validation
  services/
    gmail/       OAuth client, account/token service, Gmail API wrapper
    ai/          provider, structured-output runner, prompt helpers,
                 classification / summarization / replyGeneration / emailAnalysis / dailySummary
    automation/  rule engine, unanswered detection
    emailService.js, ruleService.js, analyticsService.js, ...
  jobs/          processors (sync, classify, automate, unanswered, daily summary), cron scheduler
  queues/        BullMQ queue + worker (QUEUE_MODE=redis) or in-process (inline)
  sockets/       Socket.IO (JWT handshake, one room per user)
  middleware/    auth, validation, rate limiting, errors
```
Pipeline: scheduler (5 min) → `syncAccount` → new emails stored, `email:new` + notification → `classifyEmail` (if `autoClassify`) → `runAutomations` for `email_received` / `email_classified`. Hourly: `detectUnanswered`. Every minute: due reminders are delivered. Hourly: daily summaries at each user's local hour.

## API overview (all under `/api`, JSON `{ success, data }`)
`auth` · `users` · `gmail` · `emails` · `ai` · `automations` · `analytics` · `notifications` · `settings`. Full list with summaries in Swagger. Request bodies are validated with zod and errors return `{ success:false, message, details:[{path,message}] }`.

Realtime (Socket.IO, connect with `auth: { token: <accessToken> }`): `email:new`, `email:classified`, `draft:ready`, `automation:executed`, `notification:new`, `email:awaiting-reply`.

Automation rules: trigger (`email_received` | `email_classified` | `unanswered`), conditions on `category, priority, urgency, sentiment, sender, senderDomain, subject` with `equals, contains, startsWith, endsWith, in, gte, lte`, and actions `flag_important, flag_urgent, set_category, mark_read, archive, generate_draft, create_reminder, notify`. **There is intentionally no "send email" action**: automations can create drafts, never send.

## Security summary
- Passwords: bcrypt (cost 12). Access JWT 15 min; refresh tokens are hashed in the DB, rotated on use, reuse revokes all sessions; httpOnly cookie supported.
- Gmail tokens encrypted at rest with AES-256-GCM; never returned by the API or logged (auth headers redacted).
- OAuth `state` is a signed, 10-minute token bound to a one-time cookie (CSRF); signed with a separate key so it can never act as an access token.
- Every email/draft/rule/notification query is scoped by `user`; foreign ids return 404.
- Sending (`/emails/send`, `/emails/:id/reply`, `/ai/drafts/:id/send`) requires `confirm: true`; draft sending uses an atomic claim so it can happen only once. Header-injection characters are rejected.
- Email content is treated as untrusted in prompts; AI output is schema-validated before storage.
- Helmet, CORS limited to `CLIENT_URL`, global + auth + AI + send rate limits, request size limit, Mongo-operator stripping.

## Known limitations
- **Single instance recommended.** Socket.IO uses the in-memory adapter and rate limits / TTL caches are per process, so run one API instance (it also runs the worker and scheduler). Scaling out needs `@socket.io/redis-adapter` and a shared rate-limit store (not included). Job enqueueing and rule execution are already duplicate-safe.
- Mail arrives by polling every 5 minutes (Gmail history API); push via Pub/Sub is not implemented. A manual `POST /emails/sync` is available.
- Stored per email: metadata, snippet, and a plain-text body (max 20 000 chars) cached on first open. HTML bodies and attachment contents are not stored; there is no attachment download endpoint yet (metadata only).
- Swagger lists every route with summaries but request/response schemas are summarised, not exhaustive.
- Analytics days are UTC days.

## Testing
```bash
npm test
```
Uses `mongodb-memory-server`. If it cannot download MongoDB (offline / restricted network), point it at an installed binary: `MONGOMS_SYSTEM_BINARY=/path/to/mongod MONGOMS_VERSION=<its version> npm test`.
The BullMQ test starts a local `redis-server` and is skipped unless `REDIS_SERVER_BIN=/path/to/redis-server` is set.
Last run: 8 suites, 76 tests, all passing (`docs/TEST_RESULTS.txt`).

## Deployment
1. **Environment:** set `NODE_ENV=production`, strong random secrets, `CLIENT_URL` (exact frontend origin), the Google redirect URIs for your HTTPS domain, `QUEUE_MODE=redis`, `REDIS_URL`, `MONGO_URI`. In production cookies are `secure`, so serve the API over HTTPS (behind a reverse proxy; `trust proxy` is already set to 1).
2. **Redis** must use `maxmemory-policy noeviction` (BullMQ requirement). Managed Redis services usually let you set this.
3. **Docker:** `docker compose up --build` starts API + MongoDB + Redis (provided config is untested here).
4. **Without Docker:** `npm ci --omit=dev && node src/server.js` under a process manager (systemd, PM2) with one instance.
5. Check `GET /api/health`, then connect Gmail following `docs/GMAIL_OAUTH_SETUP.md`.
6. Back up MongoDB; rotating `TOKEN_ENCRYPTION_KEY` requires users to reconnect Gmail (stored tokens become undecryptable).
