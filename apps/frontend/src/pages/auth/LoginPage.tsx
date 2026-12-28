import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Lock, User } from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/services/api';

const loginFormSchema = z.object({
  email: z.string().trim().email('Enter an email address in the format you@example.com.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      navigate(getDefaultRouteForRole(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    }
  };

  return (
    <div className="bg-command-mesh flex min-h-[100dvh] flex-col justify-between text-slate-900">
      <div className="grid h-1 w-full grid-cols-3" aria-hidden="true">
        <div className="bg-red-700" />
        <div className="bg-navy-800" />
        <div className="bg-sky-500" />
      </div>
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 pt-5 text-xs sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 font-medium text-slate-600 shadow-2xs transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
        <Link
          to="/u/1-maharashtra-bn-ncc-demo"
          className="rounded-full border border-orange-200 bg-orange-50/90 px-3 py-1.5 font-semibold text-[#d94e14] transition-colors hover:bg-orange-100"
        >
          Demo Unit Portal &rarr;
        </Link>
      </div>

      <main className="mx-auto my-auto w-full max-w-[440px] px-4 py-8 sm:px-6">
        <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.14)] backdrop-blur-sm sm:p-9">
          <div className="text-center">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-[2.2rem]">
              <span>NCC</span>
              <span className="text-[#ea580c]">Desk</span>
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Sign in to manage cadets, parades &amp; unit operations
            </p>
            <div className="mt-4 flex items-center justify-center gap-2" aria-hidden="true">
              <span className="h-[3px] w-7 rounded-full bg-[#ea580c]" />
              <span className="h-[3px] w-7 rounded-full bg-slate-200" />
              <span className="h-[3px] w-7 rounded-full bg-emerald-600" />
            </div>
          </div>

          <form
            method="POST"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="mt-8 space-y-6"
          >
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-slate-800">
              Official Email Address <span aria-hidden="true">*</span>
            </label>
            <div className="relative mt-1">
              <User
                className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                placeholder="Enter your official email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                className="h-11 w-full border-0 border-b border-slate-200 bg-transparent pl-7 pr-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-b-2 focus:border-[#ea580c] focus:outline-none"
                {...register('email')}
              />
            </div>
            {errors.email ? (
              <p id="login-email-error" className="mt-1.5 text-xs font-medium text-red-700">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-800">
                Password <span aria-hidden="true">*</span>
              </label>
              <Link
                to="/register"
                className="text-xs font-semibold text-[#c2410c] hover:underline"
              >
                Register new unit?
              </Link>
            </div>
            <div className="relative mt-1">
              <Lock
                className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                className="h-11 w-full border-0 border-b border-slate-200 bg-transparent pl-7 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-b-2 focus:border-[#ea580c] focus:outline-none"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password ? (
              <p id="login-password-error" className="mt-1.5 text-xs font-medium text-red-700">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#ea580c] to-[#d94e14] px-6 text-sm font-semibold text-white shadow-[0_10px_25px_-5px_rgba(234,88,12,0.45)] transition-all hover:from-[#d94e14] hover:to-[#c2410c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c] focus-visible:ring-offset-2 active:scale-[0.98] disabled:opacity-60"
          >
            <span>{isSubmitting ? 'Signing in...' : 'Sign in to dashboard'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          NCCDesk &copy; {new Date().getFullYear()}. All rights reserved.
        </p>
      </main>

      <div className="h-4" aria-hidden="true" />
    </div>
  );
}
