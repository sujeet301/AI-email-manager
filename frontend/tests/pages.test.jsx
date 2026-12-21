import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi, renderApp, resetAuth, trackReactWarnings } from './helpers';

beforeEach(resetAuth);
let tracker;
beforeEach(() => { tracker = trackReactWarnings(vi); });
afterEach(() => tracker.restore());

// Every route renders against realistic API data, shows its key content, and raises no React warnings
// (missing keys, invalid DOM nesting, refs on function components, unknown props...).
const ROUTES = [
  ['/', () => screen.findByText('Mail pipeline')],
  ['/inbox', () => screen.findByText('Server outage')],
  ['/important', () => screen.findByRole('heading', { name: 'Important' })],
  ['/urgent', () => screen.findByRole('heading', { name: 'Urgent' })],
  ['/search?q=server', () => screen.findByText('Results for "server"')],
  ['/mail/e1', () => screen.findByText('incident.pdf')],
  ['/assistant', () => screen.findByText('Choose an email to work on')],
  ['/assistant?emailId=e1', () => screen.findByRole('button', { name: 'Summarise this email' })],
  ['/drafts', () => screen.findByText('Re: Server outage')],
  ['/automations', () => screen.findByText('Urgent alert')],
  ['/analytics', () => screen.findByText('Email volume')],
  ['/settings', () => screen.findByText('Gmail connection')],
  ['/does-not-exist', () => screen.findByText('Page not found')],
];

describe('every page renders', () => {
  it.each(ROUTES)('%s', async (route, ready) => {
    mockApi();
    renderApp(route);
    expect(await ready()).toBeInTheDocument();
    expect(tracker.warnings()).toEqual([]);
  });
});

describe('app shell', () => {
  it('has a skip link, main landmark, navigation with every section and live counts', async () => {
    mockApi();
    renderApp('/');
    await screen.findByText('Mail pipeline');
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    for (const label of ['Overview', 'Inbox', 'Important', 'Urgent', 'AI Assistant', 'AI Drafts', 'Automations', 'Analytics', 'Settings']) {
      expect(within(nav).getByRole('link', { name: new RegExp(`^${label}`) })).toBeInTheDocument();
    }
    await waitFor(() => expect(nav).toHaveTextContent('14')); // unread badge from /analytics/overview
    expect(within(nav).getByRole('link', { name: /^Overview/ })).toHaveAttribute('aria-current', 'page');
  });

  it('shows the Gmail connection state in the top bar', async () => {
    mockApi();
    renderApp('/');
    expect((await screen.findAllByTitle('test@gmail.com')).length).toBeGreaterThan(0);
  });

  it('flags a disconnected Gmail account', async () => {
    mockApi({ 'GET /gmail/status': { connected: false, accounts: [{ _id: 'a1', email: 'test@gmail.com', status: 'revoked' }] } });
    renderApp('/');
    expect(await screen.findByText('Gmail access was revoked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reconnect Gmail' })).toBeInTheDocument();
  });

  it('overview numbers come from the API, not constants', async () => {
    mockApi();
    renderApp('/');
    expect(await screen.findByText('Total emails')).toBeInTheDocument();
    expect(await screen.findByText('120')).toBeInTheDocument();
    expect(screen.getByText('Classify 20 waiting')).toBeInTheDocument();
    expect(screen.getByText('You have 1 urgent email waiting.')).toBeInTheDocument();
  });
});
