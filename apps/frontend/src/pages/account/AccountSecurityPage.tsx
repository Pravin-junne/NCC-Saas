import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, KeyRound, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, ApiClientError } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z
      .string()
      .min(10, 'New password must be at least 10 characters.')
      .max(128, 'New password must be 128 characters or fewer.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirmation do not match.',
    path: ['confirmPassword'],
  });

type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;

export function AccountSecurityPage() {
  const { user } = useAuth();
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    mode: 'onBlur',
  });

  const changePasswordMutation = useMutation({
    mutationFn: (payload: { currentPassword: string; newPassword: string }) =>
      apiRequest<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      reset();
      setFeedback({
        type: 'success',
        message: res.message || 'Password updated cleanly.',
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Unable to update password.',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Account &amp; Security
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review your active identity details and rotate your account password.
        </p>
      </div>

      <div role="status" aria-live="polite">
        {feedback && (
          <div
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              className="rounded p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-slate-600" />
              <CardTitle>Session Profile</CardTitle>
            </div>
            <CardDescription>Server-verified identity and tenant scope.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <dl className="space-y-2.5">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Full Name</dt>
                <dd className="font-medium text-slate-900">{user?.fullName ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-mono text-xs text-slate-800">{user?.email ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Role</dt>
                <dd>
                  <Badge variant="default">{user?.role ?? 'UNKNOWN'}</Badge>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Assigned Unit</dt>
                <dd className="text-right font-medium text-slate-900">
                  {user?.unitName || 'Platform Administration'}
                </dd>
              </div>
            </dl>

            {user?.permissions && user.permissions.length > 0 && (
              <div className="border-t border-slate-200 pt-3">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Granted Permissions ({user.permissions.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {user.permissions.map((perm) => (
                    <Badge key={perm} variant="neutral">
                      {perm}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-slate-600" />
              <CardTitle id="password-form-heading">Change Password</CardTitle>
            </div>
            <CardDescription>
              Use a strong passphrase with at least 10 characters.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              aria-labelledby="password-form-heading"
              onSubmit={handleSubmit((values) =>
                changePasswordMutation.mutate({
                  currentPassword: values.currentPassword,
                  newPassword: values.newPassword,
                }),
              )}
              className="space-y-4"
              noValidate
            >
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="current-password"
                    className="text-sm font-medium text-slate-700"
                  >
                    Current Password <span aria-hidden="true">*</span>
                  </label>
                  <button
                    type="button"
                    aria-pressed={showCurrent}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    onClick={() => setShowCurrent((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    {showCurrent ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showCurrent ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <Input
                  id="current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  aria-invalid={errors.currentPassword ? 'true' : 'false'}
                  aria-describedby={errors.currentPassword ? 'current-password-error' : undefined}
                  {...register('currentPassword')}
                />
                {errors.currentPassword && (
                  <p id="current-password-error" className="mt-1 text-xs text-rose-600">
                    {errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="new-password" className="text-sm font-medium text-slate-700">
                    New Password <span aria-hidden="true">*</span>
                  </label>
                  <button
                    type="button"
                    aria-pressed={showNew}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    onClick={() => setShowNew((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    {showNew ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showNew ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <p id="new-password-hint" className="mb-1.5 text-xs text-slate-500">
                  Minimum 10 characters; up to 128 characters allowed.
                </p>
                <Input
                  id="new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={128}
                  required
                  aria-invalid={errors.newPassword ? 'true' : 'false'}
                  aria-describedby={
                    errors.newPassword ? 'new-password-hint new-password-error' : 'new-password-hint'
                  }
                  {...register('newPassword')}
                />
                {errors.newPassword && (
                  <p id="new-password-error" className="mt-1 text-xs text-rose-600">
                    {errors.newPassword.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Confirm New Password <span aria-hidden="true">*</span>
                </label>
                <Input
                  id="confirm-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                  aria-describedby={errors.confirmPassword ? 'confirm-password-error' : undefined}
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword && (
                  <p id="confirm-password-error" className="mt-1 text-xs text-rose-600">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting || changePasswordMutation.isPending}
              >
                {changePasswordMutation.isPending ? 'Updating Password...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
