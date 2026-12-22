# Gmail OAuth setup

The backend uses one Google OAuth client for two flows: **connect Gmail** (`/api/gmail/*`) and **Google login** (`/api/auth/google*`).

## 1. Google Cloud project
1. Open <https://console.cloud.google.com/> and create a project.
2. **APIs & Services → Library →** enable **Gmail API**.
3. **OAuth consent screen:** user type *External*, fill in the app name and support email.
   - Add these scopes: `openid`, `email`, `profile`, and `https://www.googleapis.com/auth/gmail.modify`.
   - While the app is in **Testing**, add your Google accounts under **Test users**.
4. **Google Auth Platform → Clients → Create client → Web application.** Add **Authorized redirect URIs** for every environment you use:
   - Local Gmail connect: `http://localhost:5000/api/gmail/callback`
   - Local Google login: `http://localhost:5000/api/auth/google/callback`
   - Production Gmail connect: `https://YOUR-VERCEL-DOMAIN/api/gmail/callback`
   - Production Google login: `https://YOUR-VERCEL-DOMAIN/api/auth/google/callback`

   When the frontend is on Vercel and `frontend/vercel.json` proxies `/api/*` to Render, the production callback URLs must use the **Vercel origin**. Google sends the browser to Vercel, which proxies the callback to Render; this keeps the OAuth nonce and refresh cookies on the frontend's origin. Do not use the Render URL for production callbacks in this setup. Replace `YOUR-VERCEL-DOMAIN` with the exact deployed frontend hostname (for example, `mailpilot-ecru.vercel.app`). Google requires an exact match, including scheme, host, and path.
5. Copy the client ID and secret into `.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:5000/api/gmail/callback
   GOOGLE_LOGIN_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
   ```
   In Render production, set `GOOGLE_REDIRECT_URI` and `GOOGLE_LOGIN_REDIRECT_URI` to the matching Vercel URLs above. Set `CLIENT_URL` to the Vercel origin as well. The two production callback values must match the Google Cloud authorized redirect URI entries **exactly** (scheme, host, and path). Keep `GOOGLE_CLIENT_SECRET` only in the backend environment, never in Vercel's frontend variables or Git.

## 2. Scopes requested
| Flow | Scopes |
|---|---|
| Google login | `openid email profile` |
| Connect Gmail | `openid email profile gmail.modify` |

`gmail.modify` is the narrowest scope that covers reading, sending, archiving and read/unread changes. It does **not** allow permanent deletion.

## 3. Flow
1. Frontend calls `GET /api/gmail/connect` (bearer token) and receives `{ data: { url } }`.
2. The browser is sent to `url`; the user consents on Google.
3. Google redirects to `/api/gmail/callback`. The backend verifies the signed `state` plus a one-time httpOnly cookie, exchanges the code, encrypts the tokens (AES-256-GCM) and stores them.
4. The backend redirects to `CLIENT_URL/settings?gmail=connected` (or `?gmail=error`).
5. `POST /api/emails/sync` (or the 5-minute scheduler) pulls mail.

Google login: send the browser to `GET /api/auth/google`. On success the backend sets the refresh cookie and redirects to `CLIENT_URL/auth/callback`; the frontend then calls `POST /api/auth/refresh` to receive its access token (no tokens appear in URLs).

## 4. Common problems
- **`redirect_uri_mismatch`**: the URI in `.env` differs from the console entry.
- **Production `redirect_uri_mismatch` with Vercel + Render**: copy the `redirect_uri` shown in Google's error page exactly into **Google Auth Platform → Clients → your web client → Authorized redirect URIs**. Confirm Render's corresponding `GOOGLE_*_REDIRECT_URI` variable has that same value, then redeploy the backend. For Google login, the expected production path is `/api/auth/google/callback`; for Gmail connect, it is `/api/gmail/callback`.
- **`access_denied` / "app not verified"**: add your account as a Test user.
- **No refresh token**: the connect URL forces `prompt=consent`, but if the account already granted access, remove the app at <https://myaccount.google.com/permissions> and reconnect. The backend refuses to store an account without a refresh token.
- **Connection stops after about 7 days**: Google expires refresh tokens for *External* apps left in **Testing** status. Reconnect, or publish the app.
- **Going to production**: `gmail.modify` is a *restricted* scope. Publishing for general users requires Google's OAuth app verification and, for restricted scopes, a security assessment. Plan for this before launch. For personal use, Testing mode with your own account works.
- **`invalid_grant`**: the user revoked access. The API returns 409 and marks the account `revoked`; reconnect.
