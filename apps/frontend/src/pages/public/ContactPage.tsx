import { Link } from 'react-router-dom';
import { Clock, Mail, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <div className="space-y-3">
        <Badge variant="default">Platform Desk</Badge>
        <h1 className="font-bold tracking-tight text-slate-950">Contact Platform Support</h1>
        <p className="text-base text-slate-600">
          Questions about unit onboarding, verification, or institutional subscriptions? Register
          your NCC unit online or connect with our onboarding desk.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Institutional Onboarding Desk</CardTitle>
            <CardDescription>
              Direct assistance for ANOs, CTOs, and institution principals.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 text-[#d94e14]" aria-hidden="true" />
              <div>
                <p className="font-medium text-slate-900">Support Email</p>
                <p className="text-slate-600">support@nccmanagement.example.in</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 text-[#d94e14]" aria-hidden="true" />
              <div>
                <p className="font-medium text-slate-900">Support Hours</p>
                <p className="text-slate-600">Monday – Saturday, 09:30 – 18:00 IST</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-t-[3px] border-t-[#ea580c] bg-orange-50/30">
          <CardHeader>
            <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-[#d94e14] text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>Ready to Onboard Your Unit?</CardTitle>
            <CardDescription>
              Submit your institutional profile and verification letter online in under 3 minutes.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link to="/register">
              <Button className="rounded-full">Register Your NCC Unit</Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" className="rounded-full">
                Sign In
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
