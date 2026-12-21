import axios from 'axios';

export const baseURL = import.meta.env.VITE_API_URL || '/api';
export const api = axios.create({ baseURL, withCredentials: true, timeout: 30000 });

// The access token lives in memory only; the refresh token is an httpOnly cookie the browser sends by itself.
let accessToken = null;
export const tokenStore = { get: () => accessToken, set: (t) => { accessToken = t; } };

export class ApiError extends Error {
  constructor(message, status = 0, details) { super(message); this.name = 'ApiError'; this.status = status; this.details = details; }
  get isNetwork() { return this.status === 0; }
  get isAiUnavailable() { return this.status === 503 || this.status === 502; }
}

function normalize(err) {
  if (err instanceof ApiError) return err;
  const r = err.response;
  if (!r) return new ApiError(err.code === 'ECONNABORTED' ? 'The request timed out' : 'Cannot reach the server', 0);
  return new ApiError(r.data?.message || 'Request failed', r.status, r.data?.details);
}

api.interceptors.request.use((cfg) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`;
  return cfg;
});

// Refresh tokens rotate and reuse revokes every session, so refreshes must never run twice at once:
// one in-flight promise per tab, plus a Web Lock across tabs.
let inflight = null;
export function refreshSession() {
  inflight ||= (async () => {
    const run = () => axios.post(`${baseURL}/auth/refresh`, {}, { withCredentials: true, timeout: 15000 });
    try {
      const res = globalThis.navigator?.locks ? await navigator.locks.request('mailpilot-refresh', run) : await run();
      accessToken = res.data.data.accessToken;
      return res.data.data;
    } catch (err) {
      accessToken = null;
      throw normalize(err);
    } finally {
      setTimeout(() => { inflight = null; }, 0);
    }
  })();
  return inflight;
}

// test hook: forget a finished refresh so tests do not leak into each other
export const _resetRefreshState = () => { inflight = null; };

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const { config, response } = error;
    const isAuthCall = config?.url?.startsWith('/auth/');
    if (response?.status === 401 && config && !config._retry && !isAuthCall) {
      config._retry = true;
      try {
        await refreshSession();
        config.headers.Authorization = `Bearer ${accessToken}`;
        return api(config);
      } catch {
        window.dispatchEvent(new Event('auth:expired'));
      }
    }
    throw normalize(error);
  }
);

const unwrap = (p) => p.then((r) => r.data.data);
export const get = (url, params) => unwrap(api.get(url, { params }));
export const post = (url, body) => unwrap(api.post(url, body ?? {}));
export const patch = (url, body) => unwrap(api.patch(url, body ?? {}));
export const put = (url, body) => unwrap(api.put(url, body ?? {}));
export const del = (url, body) => unwrap(api.delete(url, { data: body }));
