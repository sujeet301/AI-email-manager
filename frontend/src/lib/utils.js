import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...args) => twMerge(clsx(args));

export function timeAgo(date) {
  if (!date) return '';
  const s = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 45) return 'just now';
  const units = [['min', 60], ['h', 3600], ['d', 86400], ['w', 604800]];
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 604800) return `${Math.round(s / 86400)} d ago`;
  void units;
  return formatDate(date);
}
export function formatDate(date, withTime = false) {
  if (!date) return '';
  const d = new Date(date);
  const opts = withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' };
  return new Intl.DateTimeFormat(undefined, opts).format(d);
}
export const senderName = (from) => from?.name?.trim() || from?.email || 'Unknown sender';
export const initials = (s = '?') => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export const titleCase = (s = '') => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export function formatBytes(n = 0) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
export const shortDay = (iso) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
export const weekday = (iso) => new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
