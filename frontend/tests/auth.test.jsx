import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fail, mockApi, renderApp, resetAuth } from './helpers';

beforeEach(resetAuth);
const anonymous = { 'POST /auth/refresh': fail(401, 'Invalid refresh token') };

describe('session handling', () => {
  it('refreshes exactly once at startup, even under React StrictMode (rotating tokens)', async () => {
    const m = mockApi();
    renderApp('/', { strict: true });
    expect(await screen.findByText(/Good (morning|afternoon|evening), Test/)).toBeInTheDocument();
    expect(m.to('POST', '/auth/refresh')).toHaveLength(1);
  });

  it('sends signed-out visitors to the login page', async () => {
    mockApi(anonymous);
    renderApp('/inbox');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('keeps signed-in users away from the login page', async () => {
    mockApi();
    renderApp('/login');
    expect(await screen.findByText(/Good (morning|afternoon|evening), Test/)).toBeInTheDocument();
  });

  it('signs out through the account menu', async () => {
    const m = mockApi();
    const user = userEvent.setup();
    renderApp('/');
    await screen.findByText(/Good (morning|afternoon|evening), Test/);
    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    await user.click(await screen.findByRole('menuitem', { name: /Sign out/ }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(m.to('POST', '/auth/logout')).toHaveLength(1);
  });

  it('shows a Google failure on the login page', async () => {
    mockApi(anonymous);
    renderApp('/login?error=google');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Google sign-in did not complete/);
  });
});

describe('login and registration forms', () => {
  it('validates before calling the server', async () => {
    const m = mockApi(anonymous);
    const user = userEvent.setup();
    renderApp('/login');
    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(m.to('POST', '/auth/login')).toHaveLength(0);
  });

  it('logs in and lands on the overview', async () => {
    const m = mockApi(anonymous);
    const user = userEvent.setup();
    renderApp('/login');
    await user.type(await screen.findByLabelText('Email'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), 'Passw0rdOK');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Good (morning|afternoon|evening), Test/)).toBeInTheDocument();
    expect(m.last('POST', '/auth/login').body).toEqual({ email: 'test@example.com', password: 'Passw0rdOK' });
  });

  it('shows a clear message for a wrong password', async () => {
    mockApi({ ...anonymous, 'POST /auth/login': fail(401, 'Invalid email or password') });
    const user = userEvent.setup();
    renderApp('/login');
    await user.type(await screen.findByLabelText('Email'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'nope');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Incorrect email or password.')).toBeInTheDocument();
  });

  it('registration enforces the password rule and reports a taken email on the field', async () => {
    const m = mockApi({ ...anonymous, 'POST /auth/register': fail(409, 'Email already registered') });
    const user = userEvent.setup();
    renderApp('/register');
    await user.type(await screen.findByLabelText('Name'), 'New User');
    await user.type(screen.getByLabelText('Email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'onlyletters');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Include at least one letter and one number')).toBeInTheDocument();
    expect(m.to('POST', '/auth/register')).toHaveLength(0);
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'Passw0rdOK');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('An account with this email already exists')).toBeInTheDocument();
  });

  it('maps server-side validation details onto the fields', async () => {
    mockApi({ ...anonymous, 'POST /auth/register': fail(400, 'Validation failed', [{ path: 'password', message: 'Too weak for the server' }]) });
    const user = userEvent.setup();
    renderApp('/register');
    await user.type(await screen.findByLabelText('Name'), 'N');
    await user.type(screen.getByLabelText('Email'), 'n@example.com');
    await user.type(screen.getByLabelText('Password'), 'Passw0rdOK');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByText('Too weak for the server')).toBeInTheDocument());
  });
});
