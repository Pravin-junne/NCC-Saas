import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { getDefaultRouteForRole, useAuth } from '@/hooks/useAuth';

export function UnauthorizedPage() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4">
      <main className="w-full max-w-md">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-md bg-red-50 text-red-700">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
            <CardDescription>
              Your account role or assigned operator permissions do not grant access to this page.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center gap-3">
            <Link to={user ? getDefaultRouteForRole(user.role) : '/'}>
              <Button>Return to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
