import { useEffect, useState } from 'react';
import { baseURL } from '@/lib/api';
import { Logo } from '@/components/layout/Logo';

const HEALTH_TIMEOUT_MS = 10000;
const STARTUP_WINDOW_MS = 90000;
const RETRY_DELAY_MS = 1500;

export function BackendStartupGate({ children }) {
  const [phase, setPhase] = useState('connecting');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let activeController;
    const startedAt = Date.now();
    const healthUrl = `${baseURL.replace(/\/$/, '')}/health`;

    async function checkBackend() {
      while (!cancelled && Date.now() - startedAt < STARTUP_WINDOW_MS) {
        activeController = new AbortController();
        const timeout = setTimeout(() => activeController?.abort(), HEALTH_TIMEOUT_MS);

        try {
          const response = await fetch(healthUrl, {
            method: 'GET',
            cache: 'no-store',
            signal: activeController.signal,
          });
          if (!response.ok) throw new Error(`Health check returned ${response.status}`);
          if (!cancelled) setPhase('ready');
          return;
        } catch {
          if (cancelled) return;
          const elapsed = Date.now() - startedAt;
          if (elapsed >= 15000) setPhase('waiting');
        } finally {
          clearTimeout(timeout);
          activeController = undefined;
        }

        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }

      if (!cancelled) setPhase('offline');
    }

    checkBackend();
    return () => {
      cancelled = true;
      activeController?.abort();
    };
  }, [retryKey]);

  if (phase === 'ready') return children;

  return (
    <main className="relative grid min-h-dvh overflow-hidden bg-[#090c11] text-slate-100" role="status" aria-live="polite">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{ backgroundImage: 'linear-gradient(rgba(50, 75, 95, .16) 1px, transparent 1px), linear-gradient(90deg, rgba(50, 75, 95, .16) 1px, transparent 1px)', backgroundSize: '48px 48px' }}
      />
      <div className="absolute left-1/2 top-[18%] flex -translate-x-1/2 flex-col items-center gap-5 text-center">
        <Logo className="opacity-90" />
        <p className="font-mono text-xs tracking-[0.16em] text-sky-300/75">
          {phase === 'offline' ? 'API CONNECTION FAILED' : phase === 'waiting' ? 'WAITING FOR API...' : 'CONNECTING TO API...'}
        </p>
      </div>

      <div className="absolute left-1/2 top-[52%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-6">
        <div className="relative grid size-9 place-items-center rounded border border-cyan-400/50 bg-cyan-400/[0.04] shadow-[0_0_24px_rgba(34,211,238,0.08)]" aria-hidden="true">
          <span className={`size-1.5 rounded-sm bg-cyan-300 shadow-[0_0_10px_2px_rgba(34,211,238,0.8)] ${phase === 'offline' ? '' : 'animate-pulse'}`} />
        </div>
        {phase === 'offline' && (
          <div className="max-w-xs text-center">
            <p className="text-sm text-slate-300">Mailpilot couldn’t reach the backend.</p>
            <button
              type="button"
              onClick={() => { setPhase('connecting'); setRetryKey((key) => key + 1); }}
              className="mt-4 rounded-md border border-cyan-400/40 px-4 py-2 text-sm text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-300/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
