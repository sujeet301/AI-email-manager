import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { _resetRefreshState, api, tokenStore } from '@/lib/api';
import { AppProviders } from '@/app/providers';
import { resetBootstrap } from '@/context/AuthContext';
import App from '@/App';
import { defaults } from './fixtures';

export const fail = (status, message = 'Request failed', details) => ({ __fail: true, status, message, details });

const toRegex = (path) => new RegExp(`^${path.replace(/:[^/]+/g, '[^/]+')}$`);

// Replaces the network with a route table. Returns the recorded calls so tests can assert what the UI sent.
export function mockApi(overrides = {}) {
  const calls = [];
  const table = { ...defaults(), ...overrides };
  const routes = Object.entries(table).map(([key, handler]) => { const [method, path] = key.split(' '); return { method, rx: toRegex(path), handler, exact: !path.includes(':') }; })
    .sort((a, b) => Number(b.exact) - Number(a.exact));

  const adapter = async (config) => {
    const method = config.method.toUpperCase();
    const url = config.url.replace(/^\/api/, '').split('?')[0];
    const body = config.data ? JSON.parse(config.data) : undefined;
    const call = { method, url, params: config.params, body, headers: config.headers?.toJSON ? config.headers.toJSON() : { ...config.headers } };
    calls.push(call);
    const route = routes.find((r) => r.method === method && r.rx.test(url));
    const err = (status, message, details) => Object.assign(new Error(message), { isAxiosError: true, config, response: status ? { status, data: { success: false, message, details } } : undefined });
    if (!route) throw err(404, `No mock for ${method} ${url}`);
    const out = typeof route.handler === 'function' ? await route.handler({ ...call, calls }) : route.handler;
    if (out?.__fail) throw out.status === 0 ? err(0, 'Network Error') : err(out.status, out.message, out.details);
    return { data: { success: true, data: out }, status: 200, statusText: 'OK', headers: {}, config };
  };
  api.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
  return {
    calls,
    to: (method, url) => calls.filter((c) => c.method === method && c.url === url),
    last: (method, url) => calls.filter((c) => c.method === method && c.url === url).at(-1),
  };
}

export const testQueryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { retry: false } } });

export function renderApp(route = '/', { strict = false } = {}) {
  const tree = (
    <MemoryRouter initialEntries={[route]}>
      <AppProviders queryClient={testQueryClient()}><App /></AppProviders>
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

// For components rendered on their own (needs the same providers the app gives them)
export function renderUi(ui, { route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AppProviders queryClient={testQueryClient()}>{ui}</AppProviders>
    </MemoryRouter>
  );
}

export function resetAuth() { resetBootstrap(); _resetRefreshState(); tokenStore.set(null); }

// React warnings (keys, DOM nesting, refs on function components...) fail the test that caused them.
export function trackReactWarnings(vi) {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  return { warnings: () => spy.mock.calls.map((c) => String(c[0])).filter((m) => m.includes('Warning:') && !m.includes('not wrapped in act')), restore: () => spy.mockRestore() };
}
