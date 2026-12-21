import animate from 'tailwindcss-animate';

const c = (v) => `hsl(var(--${v}) / <alpha-value>)`;
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        background: c('background'), foreground: c('foreground'),
        card: { DEFAULT: c('card'), foreground: c('foreground') },
        popover: { DEFAULT: c('popover'), foreground: c('foreground') },
        primary: { DEFAULT: c('primary'), foreground: c('primary-foreground') },
        secondary: { DEFAULT: c('secondary'), foreground: c('foreground') },
        muted: { DEFAULT: c('muted'), foreground: c('muted-foreground') },
        accent: { DEFAULT: c('accent'), foreground: c('foreground') },
        destructive: { DEFAULT: c('destructive'), foreground: '#fff' },
        border: c('border'), input: c('input'), ring: c('ring'),
        violet: c('violet'), cyan: c('cyan'), success: c('success'), warning: c('warning'),
      },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 3px)', sm: 'calc(var(--radius) - 6px)' },
      fontFamily: {
        sans: ['"Figtree Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Sora Variable"', '"Figtree Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'signal-flow': { '0%': { backgroundPosition: '0% 50%' }, '100%': { backgroundPosition: '200% 50%' } },
      },
      animation: { shimmer: 'shimmer 1.6s infinite', 'signal-flow': 'signal-flow 2.4s linear infinite' },
    },
  },
  plugins: [animate],
};
