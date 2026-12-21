import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { analyticsApi, automationsApi, aiApi, emailsApi, gmailApi, notificationsApi, settingsApi } from '@/api';

export const useGmailStatus = () => useQuery({ queryKey: ['gmail', 'status'], queryFn: gmailApi.status, staleTime: 60_000 });
export const useOverview = () => useQuery({ queryKey: ['analytics', 'overview'], queryFn: analyticsApi.overview });
export const useTrends = (days) => useQuery({ queryKey: ['analytics', 'trends', days], queryFn: () => analyticsApi.trends(days), placeholderData: keepPreviousData });
export const useDailySummary = () => useQuery({ queryKey: ['analytics', 'daily'], queryFn: analyticsApi.dailySummary });
export const useEmails = (params, options = {}) =>
  useQuery({ queryKey: ['emails', 'list', params], queryFn: () => emailsApi.list(params), placeholderData: keepPreviousData, ...options });
export const useGmailSearch = (q) => useQuery({ queryKey: ['emails', 'search', q], queryFn: () => emailsApi.search({ q }), enabled: !!q, staleTime: 60_000 });
export const useEmail = (id) => useQuery({ queryKey: ['email', id], queryFn: () => emailsApi.detail(id), enabled: !!id });
export const useThread = (id, enabled) => useQuery({ queryKey: ['thread', id], queryFn: () => emailsApi.thread(id), enabled: !!id && enabled, staleTime: 120_000 });
export const useDrafts = (params) => useQuery({ queryKey: ['drafts', params], queryFn: () => aiApi.drafts(params), placeholderData: keepPreviousData });
export const useRules = () => useQuery({ queryKey: ['automations'], queryFn: automationsApi.list });
export const useRuleLogs = (params) => useQuery({ queryKey: ['automation-logs', params], queryFn: () => automationsApi.logs(params), placeholderData: keepPreviousData });
export const useNotifications = (params) => useQuery({ queryKey: ['notifications', params], queryFn: () => notificationsApi.list(params), refetchInterval: 120_000 });
export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: settingsApi.get });

// Invalidates every cache that an e-mail state change can touch.
export function useEmailMutation(fn, { onSuccess } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (...args) => {
      ['emails', 'email', 'analytics', 'thread'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onSuccess?.(...args);
    },
  });
}
