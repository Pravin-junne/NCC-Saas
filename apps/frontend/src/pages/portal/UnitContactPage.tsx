import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { useUnitPortal } from '@/layouts/UnitPortalLayout';
import { apiRequest, ApiClientError } from '@/services/api';
import { UnitPageHeader } from '@/components/portal/UnitPageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const contactFormSchema = z.object({
  visitorName: z.string().trim().min(2, 'Enter your name.').max(120),
  visitorEmail: z.string().trim().email('Enter a valid email address.'),
  subject: z.string().trim().min(2, 'Enter a subject.').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(3000),
  website: z.string().optional(),
});

type ContactFormValues = z.infer<typeof contactFormSchema>;

export function UnitContactPage() {
  const {
    slug,
    portal: { unit, website },
  } = useUnitPortal();

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const submitMutation = useMutation({
    mutationFn: (values: ContactFormValues) =>
      apiRequest(`/public/units/${slug}/contact`, {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      form.reset();
      setStatusMessage({
        type: 'success',
        text: 'Your message has been submitted to the NCC unit office.',
      });
    },
    onError: (err) => {
      setStatusMessage({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Unable to send message right now.',
      });
    },
  });

  return (
    <div>
      <UnitPageHeader
        eyebrow="Unit Office"
        title={`Contact ${unit.name}`}
        description={unit.institutionName}
        maxWidthClass="max-w-5xl"
      />

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-5">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Unit Office Details</CardTitle>
            <CardDescription>Approved public contact information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
              <span>{website.contact.address}</span>
            </div>
            {website.contact.email ? (
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
                <a href={`mailto:${website.contact.email}`} className="hover:underline">
                  {website.contact.email}
                </a>
              </div>
            ) : null}
            {website.contact.phone ? (
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
                <a href={`tel:${website.contact.phone}`} className="hover:underline">
                  {website.contact.phone}
                </a>
              </div>
            ) : null}
            {website.contact.mapLocationUrl ? (
              <a
                href={website.contact.mapLocationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm font-medium text-navy-800 hover:underline"
              >
                View Campus Location on Map
              </a>
            ) : null}
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>Send an Inquiry</CardTitle>
            <CardDescription>
              Messages are delivered directly to the Unit Admin dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              method="POST"
              onSubmit={form.handleSubmit((values) => submitMutation.mutate(values))}
              noValidate
              className="space-y-4"
            >
              {statusMessage ? (
                <div
                  role="status"
                  className={`rounded-md border p-3 text-sm ${
                    statusMessage.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {statusMessage.text}
                </div>
              ) : null}

              {/* Honeypot spam trap */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website-trap">Website</label>
                <input
                  id="contact-website-trap"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  {...form.register('website')}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pub-contact-name" className="mb-1 block text-sm font-medium text-slate-800">
                    Your Name <span aria-hidden="true">*</span>
                  </label>
                  <Input
                    id="pub-contact-name"
                    autoComplete="name"
                    required
                    aria-invalid={form.formState.errors.visitorName ? 'true' : 'false'}
                    {...form.register('visitorName')}
                  />
                  {form.formState.errors.visitorName ? (
                    <p className="mt-1 text-xs text-red-700">
                      {form.formState.errors.visitorName.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="pub-contact-email" className="mb-1 block text-sm font-medium text-slate-800">
                    Email Address <span aria-hidden="true">*</span>
                  </label>
                  <Input
                    id="pub-contact-email"
                    type="email"
                    autoComplete="email"
                    required
                    aria-invalid={form.formState.errors.visitorEmail ? 'true' : 'false'}
                    {...form.register('visitorEmail')}
                  />
                  {form.formState.errors.visitorEmail ? (
                    <p className="mt-1 text-xs text-red-700">
                      {form.formState.errors.visitorEmail.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="pub-contact-subject" className="mb-1 block text-sm font-medium text-slate-800">
                  Subject <span aria-hidden="true">*</span>
                </label>
                <Input
                  id="pub-contact-subject"
                  required
                  aria-invalid={form.formState.errors.subject ? 'true' : 'false'}
                  {...form.register('subject')}
                />
                {form.formState.errors.subject ? (
                  <p className="mt-1 text-xs text-red-700">{form.formState.errors.subject.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="pub-contact-message" className="mb-1 block text-sm font-medium text-slate-800">
                  Message <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id="pub-contact-message"
                  rows={4}
                  required
                  aria-invalid={form.formState.errors.message ? 'true' : 'false'}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-600"
                  {...form.register('message')}
                />
                {form.formState.errors.message ? (
                  <p className="mt-1 text-xs text-red-700">{form.formState.errors.message.message}</p>
                ) : null}
              </div>

              <Button type="submit" disabled={submitMutation.isPending}>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{submitMutation.isPending ? 'Sending...' : 'Send Message'}</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
      </div>
    </div>
  );
}
