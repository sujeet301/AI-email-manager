import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function Field({ label, error, hint, htmlFor, className, children }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <Label htmlFor={htmlFor}>{label}</Label>}
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p role="alert" className="text-xs text-destructive">{error.message || error}</p>}
    </div>
  );
}

// Maps backend zod `details` ([{ path, message }]) onto react-hook-form fields.
export function applyServerErrors(e, setError, fields) {
  let mapped = false;
  for (const d of e.details || []) {
    const name = String(d.path).split('.')[0];
    if (fields.includes(name)) { setError(name, { message: d.message }); mapped = true; }
  }
  return mapped;
}
