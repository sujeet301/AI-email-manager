import { QueryClient } from '@tanstack/react-query';

export const makeQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // retry only transient failures (network / 5xx), never 4xx
      retry: (count, err) => (err?.status === 0 || err?.status >= 500) && err?.status !== 503 && count < 2,
    },
    mutations: { retry: false },
  },
});
