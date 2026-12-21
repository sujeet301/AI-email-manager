# Contract tests

Runs the frontend's real API layer (`src/api`, the rule builder's `toPayload`, the auth/refresh client) against a **live backend with a real MongoDB**, seeded with a small mailbox. They answer one question: do the UI and the API still agree?

```bash
# 1. start MongoDB, then the backend (dummy Google values are fine; Gmail and AI are not called)
cd ../backend
NODE_ENV=development PORT=5056 MONGO_URI=mongodb://127.0.0.1:27017/contract CLIENT_URL=http://localhost:3000 \
QUEUE_MODE=inline ENABLE_SCHEDULER=false GOOGLE_CLIENT_ID=dummy GOOGLE_CLIENT_SECRET=dummy \
JWT_ACCESS_SECRET=<40+ random chars> JWT_REFRESH_SECRET=<40+ random chars> TOKEN_ENCRYPTION_KEY=<64 hex chars> \
node src/server.js

# 2. in the frontend folder, with the same values exported for the seed script
export VITE_API_URL=http://localhost:5056/api BACKEND_DIR=$(pwd)/../backend \
  MONGO_URI=mongodb://127.0.0.1:27017/contract JWT_ACCESS_SECRET=... JWT_REFRESH_SECRET=... TOKEN_ENCRYPTION_KEY=...
npm run test:contract
```
Each run registers a fresh user, seeds `tests/contract/seed.mjs` data for it, and deletes the account at the end.

What is covered: auth and validation error shapes, settings, Gmail status shape, every inbox filter and sort, email detail shape, 503 handling when no AI key is set, drafts, **every field/operator/action combination the rule builder can produce (accepted by the backend)**, analytics shapes for 7/30/90 days, notifications, the Socket.IO handshake, account deletion.

What is not: anything that needs Google or an AI provider to answer.
