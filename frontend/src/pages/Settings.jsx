import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { gmailApi, settingsApi, usersApi } from '@/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/common/dialogs';
import { ConnectGmailButton } from '@/components/common/ConnectGmail';
import { Field, applyServerErrors } from '@/components/common/Field';
import { ErrorState, PageHeader } from '@/components/common/states';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { useGmailStatus, useSettings } from '@/hooks/queries';
import { timeAgo, titleCase } from '@/lib/utils';

function Row({ title, description, htmlFor, children }) {
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0"><Label htmlFor={htmlFor} className="text-sm">{title}</Label>{description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function ProfileCard() {
  const { user, setUser } = useAuth();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting, isDirty } } = useForm({ defaultValues: { name: user?.name || '' } });
  const onSubmit = async (v) => {
    try { const r = await usersApi.updateProfile(v); setUser(r.user); toast.success('Profile updated'); }
    catch (e) { if (!applyServerErrors(e, setError, ['name'])) toast.error(e.message); }
  };
  return (
    <Card><CardHeader><CardTitle>Profile</CardTitle><CardDescription>{user?.email}</CardDescription></CardHeader>
      <CardContent><form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label="Name" htmlFor="p-name" error={errors.name} className="sm:max-w-xs sm:flex-1"><Input id="p-name" maxLength={80} {...register('name', { required: 'Enter your name', validate: (v) => !!v.trim() || 'Enter your name' })} /></Field>
        <Button type="submit" disabled={!isDirty} loading={isSubmitting}>Save</Button>
      </form></CardContent></Card>
  );
}

function GmailCard() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useGmailStatus();
  const [target, setTarget] = useState(null);
  const disconnect = useMutation({
    mutationFn: (id) => gmailApi.disconnect(id),
    onSuccess: () => { setTarget(null); qc.invalidateQueries({ queryKey: ['gmail'] }); toast.success('Gmail disconnected'); },
    onError: (e) => { setTarget(null); toast.error(e.message); },
  });
  const accounts = data?.accounts || [];
  return (
    <Card id="gmail">
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div><CardTitle>Gmail connection</CardTitle><CardDescription className="mt-1">Mailpilot can read, send and organise mail. It cannot delete mail permanently.</CardDescription></div>
        <ConnectGmailButton variant={accounts.length ? 'outline' : 'default'}>{accounts.length ? 'Add account' : 'Connect Gmail'}</ConnectGmailButton>
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-14" /> : isError ? <ErrorState error={error} onRetry={refetch} className="py-6" />
          : accounts.length === 0 ? <p className="text-sm text-muted-foreground">No account connected yet.</p>
          : (
            <ul className="divide-y divide-border">
              {accounts.map((a) => (
                <li key={a._id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{a.email}</p><p className="text-xs text-muted-foreground">{a.lastSyncAt ? `Last synced ${timeAgo(a.lastSyncAt)}` : 'Not synced yet'}</p></div>
                  <Badge tone={a.status === 'active' ? 'success' : 'warning'}>{a.status === 'active' ? 'Connected' : titleCase(a.status)}</Badge>
                  {a.status !== 'active' && <ConnectGmailButton size="sm" variant="outline">Reconnect</ConnectGmailButton>}
                  <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => setTarget(a)}>Disconnect</Button>
                </li>
              ))}
            </ul>
          )}
      </CardContent>
      <ConfirmDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)} title="Disconnect this Gmail account?" description={`${target?.email} will be disconnected and access is revoked at Google. Your synced emails and drafts stay until you delete your account.`} confirmLabel="Disconnect" destructive loading={disconnect.isPending} onConfirm={() => disconnect.mutate(target._id)} />
    </Card>
  );
}

function zones(current) {
  let list = [];
  try { list = Intl.supportedValuesOf('timeZone'); } catch { list = []; }
  return [...new Set(['UTC', current, ...list].filter(Boolean))];
}

function PreferencesCard({ s }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: settingsApi.update,
    onSuccess: (r) => { qc.setQueryData(['settings'], r); toast.success('Saved'); },
    onError: (e) => toast.error(e.message),
  });
  const set = (patch) => save.mutate(patch);
  const tzList = useMemo(() => zones(s.timezone), [s.timezone]);
  const [hours, setHours] = useState(String(s.unansweredAfterHours));
  useEffect(() => { setHours(String(s.unansweredAfterHours)); }, [s.unansweredAfterHours]);
  const hoursValid = /^\d+$/.test(hours) && +hours >= 1 && +hours <= 720;
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <Card id="preferences">
      <CardHeader><CardTitle>AI and automation</CardTitle><CardDescription>Changes save as you make them.</CardDescription></CardHeader>
      <CardContent className="divide-y divide-border">
        <Row title="AI provider" description="Falls back to the other provider if this one has no key on the server." htmlFor="s-provider">
          <NativeSelect id="s-provider" value={s.aiProvider} onChange={(e) => set({ aiProvider: e.target.value })} className="w-40"><option value="gemini">Gemini</option><option value="openai">OpenAI</option></NativeSelect>
        </Row>
        <Row title="Default reply tone" htmlFor="s-tone">
          <NativeSelect id="s-tone" value={s.defaultTone} onChange={(e) => set({ defaultTone: e.target.value })} className="w-40"><option value="professional">Professional</option><option value="friendly">Friendly</option><option value="formal">Formal</option></NativeSelect>
        </Row>
        <Row title="Classify new mail automatically" description="Each new email gets a category, priority and summary from the AI." htmlFor="s-auto"><Switch id="s-auto" checked={s.autoClassify} onCheckedChange={(v) => set({ autoClassify: v })} /></Row>
        <Row title="Daily briefing" description="An AI summary of your last 24 hours, delivered as a notification." htmlFor="s-daily"><Switch id="s-daily" checked={s.dailySummary} onCheckedChange={(v) => set({ dailySummary: v })} /></Row>
        {s.dailySummary && (
          <>
            <Row title="Briefing time" htmlFor="s-hour"><NativeSelect id="s-hour" value={s.dailySummaryHour} onChange={(e) => set({ dailySummaryHour: Number(e.target.value) })} className="w-32">{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}</NativeSelect></Row>
            <Row title="Time zone" htmlFor="s-tz" description={s.timezone !== browserTz ? undefined : 'Matches this device.'}>
              <div className="flex gap-2">
                <NativeSelect id="s-tz" value={s.timezone} onChange={(e) => set({ timezone: e.target.value })} className="w-56">{tzList.map((z) => <option key={z}>{z}</option>)}</NativeSelect>
                {s.timezone !== browserTz && <Button variant="outline" size="sm" className="self-center" onClick={() => set({ timezone: browserTz })}>Use mine</Button>}
              </div>
            </Row>
          </>
        )}
        <Row title="Flag unanswered after" description="Important emails without a reply after this many hours are marked “awaiting reply”." htmlFor="s-hours">
          <div className="flex items-center gap-2">
            <Input id="s-hours" inputMode="numeric" className="w-20 text-right" value={hours} aria-invalid={!hoursValid} onChange={(e) => setHours(e.target.value)} onBlur={() => hoursValid && +hours !== s.unansweredAfterHours && set({ unansweredAfterHours: +hours })} />
            <span className="text-sm text-muted-foreground">hours</span>
          </div>
        </Row>
        {!hoursValid && <p role="alert" className="pt-2 text-xs text-destructive">Enter a number from 1 to 720.</p>}
      </CardContent>
    </Card>
  );
}

const NOTIFY = [['newEmail', 'New email', 'When new mail arrives'], ['classification', 'High-priority email', 'When the AI finds an urgent or high-priority email'], ['draftReady', 'Draft ready', 'When a reply draft has been written'], ['automation', 'Automation messages', 'Notifications created by your rules']];
function NotificationsCard({ s }) {
  const qc = useQueryClient();
  const save = useMutation({ mutationFn: settingsApi.update, onSuccess: (r) => qc.setQueryData(['settings'], r), onError: (e) => toast.error(e.message) });
  return (
    <Card><CardHeader><CardTitle>Notifications</CardTitle><CardDescription>Choose what appears in the bell and as pop-ups.</CardDescription></CardHeader>
      <CardContent className="divide-y divide-border">
        {NOTIFY.map(([k, t, d]) => <Row key={k} title={t} description={d} htmlFor={`n-${k}`}><Switch id={`n-${k}`} checked={s.notifications?.[k] !== false} onCheckedChange={(v) => save.mutate({ notifications: { [k]: v } })} /></Row>)}
      </CardContent></Card>
  );
}

function SecurityCard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, setError, watch, formState: { errors, isSubmitting } } = useForm({ defaultValues: { currentPassword: '', newPassword: '', confirm: '' } });
  const onSubmit = async ({ currentPassword, newPassword }) => {
    try {
      await usersApi.changePassword({ currentPassword: currentPassword || undefined, newPassword });
      toast.success('Password changed. Please sign in again.');
      await logout(); navigate('/login');
    } catch (e) {
      if (e.status === 401) setError('currentPassword', { message: 'Current password is incorrect' });
      else if (!applyServerErrors(e, setError, ['newPassword'])) toast.error(e.message);
    }
  };
  return (
    <Card><CardHeader><CardTitle>Password</CardTitle><CardDescription>Changing it signs you out everywhere. Signed up with Google only? Leave the current password empty to set one.</CardDescription></CardHeader>
      <CardContent><form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:max-w-md">
        <Field label="Current password" htmlFor="pw-cur" error={errors.currentPassword}><Input id="pw-cur" type="password" autoComplete="current-password" {...register('currentPassword')} /></Field>
        <Field label="New password" htmlFor="pw-new" error={errors.newPassword} hint="At least 8 characters with a letter and a number."><Input id="pw-new" type="password" autoComplete="new-password" {...register('newPassword', { required: 'Choose a new password', minLength: { value: 8, message: 'Use at least 8 characters' }, validate: (v) => (/[A-Za-z]/.test(v) && /\d/.test(v)) || 'Include a letter and a number' })} /></Field>
        <Field label="Repeat new password" htmlFor="pw-rep" error={errors.confirm}><Input id="pw-rep" type="password" autoComplete="new-password" {...register('confirm', { validate: (v) => v === watch('newPassword') || 'Passwords do not match' })} /></Field>
        <div><Button type="submit" loading={isSubmitting}>Change password</Button></div>
      </form></CardContent></Card>
  );
}

function DangerCard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [password, setPassword] = useState('');
  const del = useMutation({
    mutationFn: () => usersApi.deleteAccount({ confirm: 'DELETE', password: password || undefined }),
    onSuccess: async () => { toast.success('Account deleted'); await logout(); navigate('/login'); },
    onError: (e) => toast.error(e.status === 401 ? 'Password is incorrect' : e.message),
  });
  return (
    <Card className="border-destructive/30">
      <CardHeader><CardTitle>Delete account</CardTitle><CardDescription>Permanently removes your account, synced emails, drafts, automations and notifications, and revokes Mailpilot's access to Gmail. This cannot be undone.</CardDescription></CardHeader>
      <CardContent><Button variant="destructive" onClick={() => setOpen(true)}>Delete my account</Button></CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>Delete your account?</DialogTitle><DialogDescription>Type DELETE to confirm. If you set a password, enter it too.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <Input aria-label="Type DELETE to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DELETE" autoComplete="off" />
            <Input aria-label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" />
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="destructive" disabled={confirm !== 'DELETE'} loading={del.isPending} onClick={() => del.mutate()}>Delete everything</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default function Settings() {
  const qc = useQueryClient();
  const [sp, setSp] = useSearchParams();
  const location = useLocation();
  const { data, isLoading, isError, error, refetch } = useSettings();

  // Return trip from the Google consent screen: /settings?gmail=connected|error
  useEffect(() => {
    const g = sp.get('gmail');
    if (!g) return;
    if (g === 'connected') toast.success('Gmail connected. Run a sync to bring your mail in.'); else toast.error('Gmail could not be connected. Please try again.');
    qc.invalidateQueries({ queryKey: ['gmail'] });
    const n = new URLSearchParams(sp); n.delete('gmail'); setSp(n, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }); }, [location.hash, data]);

  return (
    <>
      <PageHeader title="Settings" description="Your account, Gmail connection and how the AI works for you." />
      <div className="mx-auto max-w-3xl space-y-5">
        <ProfileCard />
        <GmailCard />
        {isLoading ? <Skeleton className="h-96" /> : isError ? <ErrorState error={error} onRetry={refetch} />
          : <><PreferencesCard s={data.settings} /><NotificationsCard s={data.settings} /></>}
        <SecurityCard />
        <DangerCard />
      </div>
    </>
  );
}
