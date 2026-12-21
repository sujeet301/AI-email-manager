import { motion } from 'framer-motion';
import { Logo } from '@/components/layout/Logo';
import { fadeUp, stagger } from '@/lib/motion';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

const POINTS = [
  ['Sorted on arrival', 'Every email is classified and given a priority.'],
  ['You approve every send', 'AI writes drafts. Nothing leaves your account without your confirmation.'],
  ['Rules that run while you are away', 'Flag, label, remind and draft automatically.'],
];

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border p-12 lg:flex">
        <Logo />
        <motion.div variants={stagger(0.08)} initial="hidden" animate="show" className="max-w-md">
          <motion.h2 variants={fadeUp} className="text-[40px] font-semibold leading-[1.1]">An inbox that sorts, summarises and drafts for you.</motion.h2>
          <ul className="mt-10 space-y-6">
            {POINTS.map(([t, d]) => (
              <motion.li key={t} variants={fadeUp} className="border-l-2 border-primary/50 pl-4">
                <p className="font-medium">{t}</p><p className="mt-0.5 text-sm text-muted-foreground">{d}</p>
              </motion.li>
            ))}
          </ul>
        </motion.div>
        <div className="signal h-px w-full animate-signal-flow opacity-60" />
      </aside>
      <main className="relative flex items-center justify-center p-5 sm:p-10">
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <motion.div variants={fadeUp} initial="hidden" animate="show" className="glass w-full max-w-md rounded-xl p-7 sm:p-9">
          <div className="mb-6 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="mb-6 mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
          {children}
          <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
        </motion.div>
      </main>
    </div>
  );
}

export const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="!size-[18px]" aria-hidden>
    <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.4z" />
    <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7H1.8v3c1.9 3.7 5.7 6.3 10.2 6.3z" />
    <path fill="#FBBC05" d="M5.6 14.2a6.9 6.9 0 0 1 0-4.4v-3H1.8a11.5 11.5 0 0 0 0 10.4l3.8-3z" />
    <path fill="#EA4335" d="M12 5.4c1.7 0 3.2.6 4.4 1.7l3.300-3.300A11.400 11.400 0 0 0 12 .5 11.500 11.500 0 0 0 1.800 6.800l3.800 3C6.5 7.1 9 5.4 12 5.4z" />
  </svg>
);
