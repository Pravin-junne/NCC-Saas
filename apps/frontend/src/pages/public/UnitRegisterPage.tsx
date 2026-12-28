import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Eye, EyeOff, FileCheck2, Globe, Shield, UserCheck } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface PlanOption {
  id: string;
  code: string;
  name: string;
  maxCadets: number;
  maxOperators: number;
}

const registerFormSchema = z.object({
  unitName: z.string().trim().min(3, 'Enter your NCC unit name.').max(140),
  institutionName: z.string().trim().min(3, 'Enter college or school name.').max(180),
  wing: z.enum(['ARMY', 'NAVAL', 'AIR']),
  unitType: z.string().trim().min(2, 'Enter unit division/type.').max(80),
  address: z.string().trim().min(4, 'Enter full campus address.').max(300),
  city: z.string().trim().min(2, 'Enter city.').max(80),
  state: z.string().trim().min(2, 'Enter state.').max(80),
  pinCode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit PIN code.'),
  officialEmail: z.string().trim().email('Enter a valid official email.'),
  contactNumber: z.string().trim().min(7, 'Enter a valid contact number.').max(25),
  anoName: z.string().trim().min(2, 'Enter ANO / CTO name.').max(120),
  preferredSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only.')
    .optional()
    .or(z.literal('')),
  adminFullName: z.string().trim().min(2, 'Enter Unit Admin full name.').max(120),
  adminEmail: z.string().trim().email('Enter a valid login email.'),
  adminPhone: z.string().trim().max(25).optional(),
  adminPassword: z.string().min(10, 'Password must be at least 10 characters.').max(128),
  planCode: z.string().default('STARTER'),
  website: z.string().optional(),
});

type RegisterFormValues = z.infer<typeof registerFormSchema>;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject());
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function UnitRegisterPage() {
  const [searchParams] = useSearchParams();
  const initialPlan = searchParams.get('plan')?.toUpperCase() || 'STARTER';

  const [showPassword, setShowPassword] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    unitName: string;
    slug: string;
    adminEmail: string;
  } | null>(null);

  const plansQuery = useQuery({
    queryKey: ['public-plans'],
    queryFn: () => apiRequest<PlanOption[]>('/public/plans'),
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: {
      wing: 'ARMY',
      unitType: 'Senior Division / Senior Wing',
      planCode: initialPlan,
    },
  });

  const watchedSlug = watch('preferredSlug');

  const registerMutation = useMutation({
    mutationFn: async (values: RegisterFormValues) => {
      let verificationDocument: {
        fileName: string;
        mimeType: string;
        contentBase64: string;
      } | null = null;

      if (proofFile) {
        if (proofFile.size > 5 * 1024 * 1024) {
          throw new Error('Verification document must be 5 MB or smaller.');
        }
        const contentBase64 = await readAsDataUrl(proofFile);
        verificationDocument = {
          fileName: proofFile.name,
          mimeType: proofFile.type || 'application/pdf',
          contentBase64,
        };
      }

      return apiRequest<{ unitName: string; slug: string; adminEmail: string }>(
        '/public/units/register',
        {
          method: 'POST',
          body: JSON.stringify({
            ...values,
            verificationDocument,
          }),
        },
      );
    },
    onSuccess: (res) => {
      setServerError(null);
      setSubmittedResult(res);
    },
    onError: (err) => {
      setServerError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to submit unit registration.',
      );
    },
  });

  if (submittedResult) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <Card className="shadow-elevated">
          <CardContent className="space-y-4 p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-navy-950">Registration Submitted</h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Your NCC unit <strong>{submittedResult.unitName}</strong> is queued for Platform Super
              Admin verification. Once approved, you can sign in using{' '}
              <strong>{submittedResult.adminEmail}</strong> and publish your dedicated portal at{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-navy-900">
                /u/{submittedResult.slug}
              </code>
              .
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to="/">
                <Button variant="outline">Back to Home</Button>
              </Link>
              <Link to="/login">
                <Button>Go to Sign In</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
      <div className="space-y-3">
        <Badge variant="default">Institutional Onboarding</Badge>
        <h1 className="font-bold tracking-tight text-navy-950">Register Your NCC Unit</h1>
        <p className="max-w-2xl text-base text-slate-600">
          Onboard your school, college, or university NCC unit. All registrations are reviewed by
          Platform Super Admin before login and public portal activation.
        </p>

        <ol className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3" aria-label="Registration steps">
          {[
            { num: '1', label: 'Unit & Institution Identity', icon: Shield },
            { num: '2', label: 'ANO / CTO Admin Credentials', icon: UserCheck },
            { num: '3', label: 'Plan & Proof Upload', icon: FileCheck2 },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <li
                key={step.num}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-navy-900 shadow-2xs"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#d94e14] text-white shadow-xs">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>
                  {step.num}. {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <form
        method="POST"
        onSubmit={handleSubmit((values) => registerMutation.mutate(values))}
        noValidate
        className="space-y-6"
      >
        {serverError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            {serverError}
          </div>
        ) : null}

        {/* Honeypot */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="reg-website-trap">Website</label>
          <input
            id="reg-website-trap"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            {...register('website')}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
              <span>1. NCC Unit &amp; Institution Details</span>
            </CardTitle>
            <CardDescription>Official unit identity and reserved website URL</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-unit-name" className="mb-1 block text-sm font-medium text-slate-800">
                NCC Unit Name <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-unit-name"
                placeholder="e.g., 3 Kerala Air Squadron NCC"
                required
                aria-invalid={errors.unitName ? 'true' : 'false'}
                {...register('unitName')}
              />
              {errors.unitName ? (
                <p className="mt-1 text-xs text-red-700">{errors.unitName.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="reg-inst-name" className="mb-1 block text-sm font-medium text-slate-800">
                College / School Name <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-inst-name"
                placeholder="e.g., Model Engineering College"
                required
                aria-invalid={errors.institutionName ? 'true' : 'false'}
                {...register('institutionName')}
              />
              {errors.institutionName ? (
                <p className="mt-1 text-xs text-red-700">{errors.institutionName.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="reg-wing" className="mb-1 block text-sm font-medium text-slate-800">
                NCC Wing <span aria-hidden="true">*</span>
              </label>
              <select
                id="reg-wing"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                {...register('wing')}
              >
                <option value="ARMY">Army Wing</option>
                <option value="NAVAL">Naval Wing</option>
                <option value="AIR">Air Wing</option>
              </select>
            </div>

            <div>
              <label htmlFor="reg-type" className="mb-1 block text-sm font-medium text-slate-800">
                Division / Unit Type <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-type"
                required
                aria-invalid={errors.unitType ? 'true' : 'false'}
                {...register('unitType')}
              />
              {errors.unitType ? (
                <p className="mt-1 text-xs text-red-700">{errors.unitType.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="reg-ano" className="mb-1 block text-sm font-medium text-slate-800">
                ANO / CTO Name <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-ano"
                placeholder="Lt. / Capt. / Fg Offr Name"
                required
                aria-invalid={errors.anoName ? 'true' : 'false'}
                {...register('anoName')}
              />
              {errors.anoName ? (
                <p className="mt-1 text-xs text-red-700">{errors.anoName.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="reg-slug" className="mb-1 block text-sm font-medium text-slate-800">
                Preferred Public Website Slug
              </label>
              <Input
                id="reg-slug"
                placeholder="e.g., mec-ncc-kochi (optional)"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={errors.preferredSlug ? 'true' : 'false'}
                {...register('preferredSlug')}
              />
              <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                <Globe className="h-3 w-3 shrink-0 text-navy-700" aria-hidden="true" />
                <span>
                  Portal preview:{' '}
                  <code className="font-mono text-navy-900">
                    /u/{watchedSlug?.trim() || 'auto-generated-slug'}
                  </code>
                </span>
              </p>
              {errors.preferredSlug ? (
                <p className="mt-1 text-xs text-red-700">{errors.preferredSlug.message}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="reg-official-email"
                className="mb-1 block text-sm font-medium text-slate-800"
              >
                Official Unit Email <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-official-email"
                type="email"
                required
                aria-invalid={errors.officialEmail ? 'true' : 'false'}
                {...register('officialEmail')}
              />
              {errors.officialEmail ? (
                <p className="mt-1 text-xs text-red-700">{errors.officialEmail.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="reg-contact" className="mb-1 block text-sm font-medium text-slate-800">
                Official Contact Number <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-contact"
                type="tel"
                required
                aria-invalid={errors.contactNumber ? 'true' : 'false'}
                {...register('contactNumber')}
              />
              {errors.contactNumber ? (
                <p className="mt-1 text-xs text-red-700">{errors.contactNumber.message}</p>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-address" className="mb-1 block text-sm font-medium text-slate-800">
                Campus Address <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-address"
                required
                aria-invalid={errors.address ? 'true' : 'false'}
                {...register('address')}
              />
              {errors.address ? (
                <p className="mt-1 text-xs text-red-700">{errors.address.message}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="reg-city" className="mb-1 block text-sm font-medium text-slate-800">
                City <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-city"
                required
                aria-invalid={errors.city ? 'true' : 'false'}
                {...register('city')}
              />
              {errors.city ? (
                <p className="mt-1 text-xs text-red-700">{errors.city.message}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-state" className="mb-1 block text-sm font-medium text-slate-800">
                  State <span aria-hidden="true">*</span>
                </label>
                <Input
                  id="reg-state"
                  required
                  aria-invalid={errors.state ? 'true' : 'false'}
                  {...register('state')}
                />
              </div>
              <div>
                <label htmlFor="reg-pin" className="mb-1 block text-sm font-medium text-slate-800">
                  PIN Code <span aria-hidden="true">*</span>
                </label>
                <Input
                  id="reg-pin"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  aria-invalid={errors.pinCode ? 'true' : 'false'}
                  {...register('pinCode')}
                />
                {errors.pinCode ? (
                  <p className="mt-1 text-xs text-red-700">{errors.pinCode.message}</p>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCheck className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
              <span>2. Unit Admin (ANO / CTO) Login Account</span>
            </CardTitle>
            <CardDescription>Used to access your dashboard once verified</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-admin-name"
                className="mb-1 block text-sm font-medium text-slate-800"
              >
                Full Name <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-admin-name"
                autoComplete="name"
                required
                aria-invalid={errors.adminFullName ? 'true' : 'false'}
                {...register('adminFullName')}
              />
              {errors.adminFullName ? (
                <p className="mt-1 text-xs text-red-700">{errors.adminFullName.message}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="reg-admin-email"
                className="mb-1 block text-sm font-medium text-slate-800"
              >
                Login Email <span aria-hidden="true">*</span>
              </label>
              <Input
                id="reg-admin-email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={errors.adminEmail ? 'true' : 'false'}
                {...register('adminEmail')}
              />
              {errors.adminEmail ? (
                <p className="mt-1 text-xs text-red-700">{errors.adminEmail.message}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="reg-admin-phone"
                className="mb-1 block text-sm font-medium text-slate-800"
              >
                Mobile Number
              </label>
              <Input id="reg-admin-phone" type="tel" autoComplete="tel" {...register('adminPhone')} />
            </div>

            <div>
              <label
                htmlFor="reg-admin-pass"
                className="mb-1 block text-sm font-medium text-slate-800"
              >
                Password (min 10 chars) <span aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <Input
                  id="reg-admin-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  className="pr-10"
                  aria-invalid={errors.adminPassword ? 'true' : 'false'}
                  {...register('adminPassword')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.adminPassword ? (
                <p className="mt-1 text-xs text-red-700">{errors.adminPassword.message}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileCheck2 className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
              <span>3. Plan &amp; Authorization Proof</span>
            </CardTitle>
            <CardDescription>
              Starts with a 30-day trial upon approval; upload an institutional authorization letter
              (optional)
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-plan" className="mb-1 block text-sm font-medium text-slate-800">
                Subscription Plan
              </label>
              <select
                id="reg-plan"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                {...register('planCode')}
              >
                {(
                  plansQuery.data ?? [
                    { code: 'STARTER', name: 'Starter', maxCadets: 150, maxOperators: 2 },
                  ]
                ).map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} (up to {p.maxCadets} cadets, {p.maxOperators} operators)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="reg-proof" className="mb-1 block text-sm font-medium text-slate-800">
                Verification Document (PDF/Image, max 5 MB)
              </label>
              <input
                id="reg-proof"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => {
                  setFileError(null);
                  const file = e.target.files?.[0] ?? null;
                  if (file && file.size > 5 * 1024 * 1024) {
                    setFileError('File exceeds 5 MB limit.');
                    setProofFile(null);
                    return;
                  }
                  setProofFile(file);
                }}
                className="block w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-2 text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-navy-900 hover:border-navy-400"
              />
              {proofFile && (
                <p className="mt-1.5 text-xs font-medium text-emerald-700">
                  Selected: {proofFile.name} ({Math.round(proofFile.size / 1024)} KB)
                </p>
              )}
              {fileError ? <p className="mt-1 text-xs text-red-700">{fileError}</p> : null}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
          <p className="text-xs text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-navy-800 hover:underline">
              Sign in here
            </Link>
          </p>
          <Button type="submit" size="lg" className="rounded-full px-7" disabled={registerMutation.isPending}>
            {registerMutation.isPending ? 'Submitting Registration...' : 'Submit Unit Registration'}
          </Button>
        </div>
      </form>
    </div>
  );
}
