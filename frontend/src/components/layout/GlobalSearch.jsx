import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

// Submits to /search, which queries Gmail with its own search syntax (from:, has:attachment, ...).
export function GlobalSearch() {
  const navigate = useNavigate();
  const ref = useRef(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const submit = (e) => {
    e.preventDefault();
    const v = q.trim();
    if (v) { navigate(`/search?q=${encodeURIComponent(v)}`); ref.current?.blur(); }
  };
  return (
    <form onSubmit={submit} role="search" className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
      <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search all mail" placeholder="Search all mail (try from:name)"
        className="h-9 w-full rounded-full border border-input bg-background/40 pl-9 pr-12 text-sm transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:ring-1 focus-visible:ring-offset-0" />
      <kbd className="pointer-events-none absolute right-3 top-2 hidden rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground md:block">Ctrl K</kbd>
    </form>
  );
}
