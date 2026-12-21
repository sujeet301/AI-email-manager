# Mailpilot: frontend (Phase 2)

React + Vite dashboard for the AI Email Automation Agent backend. Dark by default (with a light theme), glass panels, electric-blue / violet / cyan accents, Framer Motion throughout, fully responsive.

![Overview](docs/screenshots/overview-desktop.jpg)

| | |
|---|---|
| ![Inbox](docs/screenshots/inbox-desktop.jpg) | ![Email](docs/screenshots/email-detail-desktop.jpg) |
| ![Rule builder](docs/screenshots/rule-builder.jpg) | ![Analytics](docs/screenshots/analytics-desktop.jpg) |

Mobile: [overview](docs/screenshots/overview-mobile.jpg) · [drawer](docs/screenshots/mobile-drawer.jpg) · [email](docs/screenshots/email-mobile.jpg) · Light theme: [overview](docs/screenshots/overview-light.jpg)

## Quick start
```bash
# the backend must be running (default http://localhost:5000)
npm install
npm run dev            # http://localhost:5173
```
In development Vite proxies `/api` and `/socket.io` to the backend (`VITE_PROXY_TARGET`, default `http://localhost:5000`). Keeping the API **same-origin** matters: the refresh token is an httpOnly cookie scoped to `/api/auth`.

Backend settings that go with this frontend: `CLIENT_URL=http://localhost:5173`, and for Google login / Gmail connect the redirect URIs from the backend's `docs/GMAIL_OAUTH_SETUP.md`.

```bash
npm run build          # dist/
npm run lint           # eslint + unresolved-import check
npm test               # 93 unit / component / page tests
npm run test:contract  # against a live backend, see tests/contract/README.md
```

## What is where
| Spec item | Implementation |
|---|---|
| Sidebar: collapsible, animated active indicator, profile, Gmail status | `components/layout/Sidebar.jsx`, mobile drawer in `AppShell.jsx` |
| Top bar: global search (`Ctrl K`), notifications, Gmail indicator, theme toggle, profile menu | `components/layout/*` |
| Overview: stats, activity chart, category chart, recent mail, automation activity, AI daily briefing, quick actions | `pages/Overview.jsx` (the mail pipeline strip shows where your mail is, from synced to drafted) |
| Inbox / Important / Urgent: badges, priority, read state, filters, sort, pagination, bulk actions | `pages/Inbox.jsx`, `components/email/*` |
| Email detail: thread, attachments (metadata), AI summary, priority, recommended action | `pages/EmailView.jsx`, `AiPanel.jsx` |
| AI Assistant: summarise, extract actions and deadlines, explain, reply, rewrite / change tone, regenerate, copy, save, send | `pages/Assistant.jsx`, `ReplyGenerator.jsx`, `DraftEditor.jsx` |
| AI Drafts: view, edit, regenerate, delete, send, filter by email and date | `pages/Drafts.jsx` |
| Automations: visual When / If / Then builder, enable/disable, edit, delete, dry-run test, execution history | `pages/Automations.jsx`, `components/automation/*` |
| Analytics: volume, categories, priority, automation stats, response activity, 7/30/90 days | `pages/Analytics.jsx` |
| Settings: profile, Gmail connect/disconnect, AI preferences, notifications, password, delete account | `pages/Settings.jsx` |
| Realtime: new mail, classification, drafts, automation runs, notifications | `context/SocketContext.jsx` |

All data comes from the API. There is no mock data in the app; when something is unavailable the UI shows an empty, error, "not configured" or "Gmail disconnected" state (`components/common/states.jsx`), with a retry where it makes sense.

## Design notes
- Type: Sora (headings, numbers) with Figtree (text), bundled via `@fontsource`, no external font requests.
- One recurring motif: the "signal line" (gradient hairline) on the active nav item, pipeline, auth screen and AI loader. Everything else stays quiet.
- Motion: page transitions, sidebar width, staggered lists, card entry, modal / drawer transitions, count-up numbers, chart entrances, AI loader, bell wiggle. `MotionConfig reducedMotion="user"` plus a CSS reduced-motion rule and `isAnimationActive` on charts honour the OS setting.
- Components in `components/ui` follow shadcn/ui conventions (Radix primitives, `cva`, `tailwind-merge`, CSS-variable theme) but are **written by hand**: the shadcn CLI could not be run in the build environment. Selects are native `<select>`s styled to match (best on mobile, work directly with react-hook-form).
- Accessibility basics: landmarks, skip link, labelled controls, focus rings, `aria-live` on results, Radix focus handling in dialogs and menus.

## Session handling (important if you change the auth code)
- The access token lives **in memory only**. The refresh token is an httpOnly cookie the browser sends itself.
- Refresh tokens rotate and a reused one revokes every session. So refreshing is single-flight: one shared promise per tab, a Web Lock across tabs, and one shared startup refresh so React StrictMode's double effect cannot cause a reuse. This is tested (`tests/api.test.js`, `tests/auth.test.jsx`) and the reuse-revocation itself was observed through nginx.
- Production needs the app and API on the **same site** (same origin through the provided nginx, or sibling subdomains), because the backend cookie is `SameSite=Strict` there.
- Every send path (`emailsApi.reply`, `aiApi.sendDraft`) throws unless called with explicit confirmation, and the UI only gets there through `SendConfirmDialog`, which shows recipient, subject and the exact text.

## Verification: what was and was not checked
Checked in this build environment:
- ESLint clean, production build, **93 unit/component/page tests** (every route renders without React warnings; auth, inbox, email view, assistant, drafts, automations, settings, realtime, API client).
- **26 contract tests against the real backend with a real MongoDB**: every inbox filter and sort, every field/operator/action the rule builder can emit, analytics shapes, error shapes, socket handshake, account deletion.
- **The deployment config run with real nginx** in front of the real backend: SPA deep links, asset caching, API proxy, security headers, the cookie refresh flow including rotation and reuse revocation, and Socket.IO over WebSocket.
- **A real browser (headless Firefox) driving the built app**: signing in through the UI, visiting every page on desktop (1440), tablet (820) and phone (390) widths, opening the drawer, rule builder and email view, toggling the theme. No console errors, no horizontal overflow at any of the three widths. Screenshots in `docs/screenshots` come from that run.

Not checked:
- **Real Google sign-in / Gmail connect, real Gmail sending, and real AI output.** The backend's Google and AI calls were never made, so AI screens were tested against fixtures, and against the real backend only for the "no provider configured" path.
- Chrome, Safari, real phones (touch, on-screen keyboard, notch insets), screen readers, colour-contrast audits, Lighthouse.
- The Docker image was never built (no Docker here). The nginx template it uses was.
- The Content-Security-Policy is shipped as **Report-Only** because I could not exercise every screen under an enforced policy in a variety of browsers. Check the console on a real session, then rename the header to `Content-Security-Policy` in `nginx.conf.template`.

Bundle (production build): 38 JS chunks, ~435 KB gzip in total; entry chunk 218 KB gzip. Pages load on demand; Recharts is only fetched for Overview and Analytics.

## Known limitations
- No "compose new email" screen: you can reply (AI draft or manual, with confirmation). The backend's `/emails/send` is not exposed in the UI.
- Message bodies are shown as plain text (that is all the backend stores). No attachment download (metadata only), matching the backend.
- Gmail-wide search (top bar) shows the first page of results; the backend's `nextPageToken` is not used yet.
- Bulk selection works per page.
- Keyboard shortcuts: only `Ctrl/Cmd K` for search.

## Deployment
```bash
docker build -t mailpilot-web .
docker run -p 8080:80 -e API_UPSTREAM=http://<api-host>:5000 mailpilot-web
```
The image builds the app and serves it with nginx (`nginx.conf.template`): SPA fallback, long-cache for hashed assets, `/api` and `/socket.io` (WebSocket) proxied to `API_UPSTREAM`, security headers. On the backend set `CLIENT_URL` to the public URL of this site and use HTTPS (cookies are `Secure` in production). On a static host instead of nginx, serve `dist/` with an index.html fallback and proxy `/api` and `/socket.io` to the API.
To add the web container to the backend's `docker-compose.yml`:
```yaml
  web:
    build: ../frontend
    environment: { API_UPSTREAM: "http://api:5000" }
    ports: ["8080:80"]
    depends_on: [api]
```
