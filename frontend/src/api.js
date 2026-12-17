import axios from 'axios';
const baseURL = import.meta.env.VITE_API_URL || '/api';
export const http = axios.create({ baseURL, withCredentials: true });
let token = null, pending = null;
export const setToken = (t) => { token = t; };
// Single flight plus a cross-tab lock: reusing a rotated refresh token revokes every session.
export function refresh() {
  const run = () => axios.post(`${baseURL}/auth/refresh`, {}, { withCredentials: true })
    .then((r) => { token = r.data.data.accessToken; return token; });
  pending ||= (navigator.locks ? navigator.locks.request('refresh', run) : run())
    .finally(() => { pending = null; });
  return pending;
}
http.interceptors.request.use((c) => { if (token) c.headers.Authorization = `Bearer ${token}`; return c; });
http.interceptors.response.use((r) => r.data.data, async (e) => {
  const c = e.config;
  if (e.response?.status === 401 && !c.retried && !/auth\/(login|register)/.test(c.url)) {
    c.retried = true;
    await refresh().catch(() => { window.location.assign('/login'); throw e; });
    return http(c);
  }
  const d = e.response?.data;
  throw new Error(d?.details?.map((x) => `${x.path}: ${x.message}`).join(', ') || d?.message || e.message);
});
