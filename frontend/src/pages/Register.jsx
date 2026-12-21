import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { AuthLayout, GoogleIcon } from './authLayout';
import { Field, applyServerErrors } from '@/components/common/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { authApi } from '@/api';

export default function Register() {
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: { name: '', email: '', password: '' } });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await signUp(values);
      navigate('/', { replace: true });
    } catch (e) {
      if (e.status === 409) setError('email', { message: 'An account with this email already exists' });
      else if (!applyServerErrors(e, setError, ['name', 'email', 'password'])) setServerError(e.message);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Connect Gmail afterwards. You stay in control of everything the AI does." footer={<>Already registered? <Link to="/login" className="text-primary hover:underline">Sign in</Link></>}>
      <Button type="button" variant="outline" className="w-full" onClick={() => window.location.assign(authApi.googleUrl)}><GoogleIcon />Sign up with Google</Button>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Name" htmlFor="name" error={errors.name}>
          <Input id="name" autoComplete="name" {...register('name', { required: 'Enter your name', maxLength: { value: 80, message: 'Keep it under 80 characters' } })} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" {...register('email', { required: 'Enter your email', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } })} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters with a letter and a number.">
          <Input id="password" type="password" autoComplete="new-password" {...register('password', {
            required: 'Choose a password', minLength: { value: 8, message: 'Use at least 8 characters' },
            validate: (v) => (/[A-Za-z]/.test(v) && /\d/.test(v)) || 'Include at least one letter and one number',
          })} />
        </Field>
        {serverError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p>}
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
