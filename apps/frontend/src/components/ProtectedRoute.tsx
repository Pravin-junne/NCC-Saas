import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { RoleName } from '@/types/auth';

interface ProtectedRouteProps {
  allowedRoles?: RoleName[];
  requiredPermissions?: string[];
  children: React.ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  requiredPermissions,
  children,
}: ProtectedRouteProps) {
  const { user, isLoading, hasPermission } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 text-sm text-slate-600">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (requiredPermissions && !requiredPermissions.every((perm) => hasPermission(perm))) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}
