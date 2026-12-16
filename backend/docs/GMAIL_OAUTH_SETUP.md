# Gmail OAuth setup

The backend uses one Google OAuth client for two flows: **connect Gmail** (`/api/gmail/*`) and **Google login** (`/api/auth/google*`).

## 1. Google Cloud project
1. Open <https://console.cloud.google.com/> and create a project.
2. **APIs & Services → Library →** enable **Gmail API**.
3. **OAuth consent screen:** user type *External*, fill in the app name and support email.
   - Add these scopes: `openid`, `email`, `profile`, and `https://www.googleapis.com/auth/gmail.modify`.
   - While the app is in **Testing**, add your Google accounts under **Test users**.
4. **Credentials → Create credentials → OAuth client ID → Web application.** Add **Authorized redirect URIs**:
   - `http://localhost:5000/api/gmail/callback`
   - `http://localhost:5000/api/auth/google/callback`
   - (production) the same two paths on your HTTPS API domain.
5. Copy the client ID and secret into `.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:5000/api/gmail/callback
   GOOGLE_LOGIN_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
   ```
   The redirect URIs in `.env` must match the console entries **exactly** (scheme, host, port, path).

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
- **`access_denied` / "app not verified"**: add your account as a Test user.
- **No refresh token**: the connect URL forces `prompt=consent`, but if the account already granted access, remove the app at <https://myaccount.google.com/permissions> and reconnect. The backend refuses to store an account without a refresh token.
- **Connection stops after about 7 days**: Google expires refresh tokens for *External* apps left in **Testing** status. Reconnect, or publish the app.
- **Going to production**: `gmail.modify` is a *restricted* scope. Publishing for general users requires Google's OAuth app verification and, for restricted scopes, a security assessment. Plan for this before launch. For personal use, Testing mode with your own account works.
- **`invalid_grant`**: the user revoked access. The API returns 409 and marks the account `revoked`; reconnect.
