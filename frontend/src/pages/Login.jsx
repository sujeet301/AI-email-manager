import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout, GoogleIcon } from './authLayout';
import { Field } from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/api';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [show, setShow] = useState(false);
  const [serverError, setServerError] = useState(params.get('error') === 'google' ? 'Google sign-in did not complete. Try again, or use your email and password.' : '');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ defaultValues: { email: '', password: '' } });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await login(values);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (e) {
      setServerError(e.status === 401 ? 'Incorrect email or password.' : e.status === 429 ? 'Too many attempts. Wait a few minutes and try again.' : e.message);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your workspace." footer={<>New here? <Link to="/register" className="text-primary hover:underline">Create an account</Link></>}>
      <Button type="button" variant="outline" className="w-full" onClick={() => window.location.assign(authApi.googleUrl)}><GoogleIcon />Continue with Google</Button>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" {...register('email', { required: 'Enter your email', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } })} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" className="pr-10" {...register('password', { required: 'Enter your password' })} />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
          </div>
        </Field>
        {serverError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p>}
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>Sign in</Button>
      </form>
    </AuthLayout>
  );
}
