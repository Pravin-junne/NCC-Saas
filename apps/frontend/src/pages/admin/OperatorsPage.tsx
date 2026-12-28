import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Plus, ShieldCheck, UserCheck, UserX, X } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExportButtons } from '@/components/ui/ExportButtons';
import { Input } from '@/components/ui/input';
import { TableSkeleton } from '@/components/ui/skeleton';

interface PermissionItem {
  id: string;
  code: string;
  module: string;
  description: string | null;
}

interface OperatorRecord {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  permissions: string[];
}

const createOperatorFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter operator full name.'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z.string().trim().optional(),
  password: z.string().min(10, 'Password must be at least 10 characters.'),
});

type CreateOperatorFormValues = z.infer<typeof createOperatorFormSchema>;

export function OperatorsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const editPermsDialogRef = useRef<HTMLDialogElement>(null);
  const resetPwdDialogRef = useRef<HTMLDialogElement>(null);

  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [activeOperator, setActiveOperator] = useState<OperatorRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const operatorsQuery = useQuery({
    queryKey: ['unit-operators'],
    queryFn: () => apiRequest<OperatorRecord[]>('/users/operators'),
  });

  const permissionsQuery = useQuery({
    queryKey: ['permission-catalog'],
    queryFn: () => apiRequest<PermissionItem[]>('/permissions'),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateOperatorFormValues>({
    resolver: zodResolver(createOperatorFormSchema),
    mode: 'onBlur',
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateOperatorFormValues & { permissionCodes: string[] }) =>
      apiRequest<OperatorRecord>('/users/operators', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['unit-operators'] });
      createDialogRef.current?.close();
      reset();
      setSelectedPerms([]);
      setFeedback({ type: 'success', message: 'Operator account created successfully.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Failed to create operator.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { isActive?: boolean; permissionCodes?: string[] };
    }) =>
      apiRequest<OperatorRecord>(`/users/operators/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['unit-operators'] });
      editPermsDialogRef.current?.close();
      setActiveOperator(null);
      setFeedback({ type: 'success', message: 'Operator updated successfully.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Failed to update operator.',
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiRequest<{ message: string }>(`/users/operators/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: password }),
      }),
    onSuccess: () => {
      resetPwdDialogRef.current?.close();
      setActiveOperator(null);
      setNewPassword('');
      setFeedback({ type: 'success', message: 'Operator password reset successfully.' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err instanceof ApiClientError ? err.message : 'Failed to reset password.',
      });
    },
  });

  const togglePerm = (code: string) => {
    setSelectedPerms((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  };

  const openCreateDialog = () => {
    setSelectedPerms(['cadets.view', 'attendance.view']);
    setFeedback(null);
    createDialogRef.current?.showModal();
  };

  const openEditPermsDialog = (operator: OperatorRecord) => {
    setActiveOperator(operator);
    setSelectedPerms(operator.permissions);
    setFeedback(null);
    editPermsDialogRef.current?.showModal();
  };

  const openResetPwdDialog = (operator: OperatorRecord) => {
    setActiveOperator(operator);
    setNewPassword('');
    setFeedback(null);
    resetPwdDialogRef.current?.showModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-bold text-navy-950">Operator Management</h1>
          <p className="text-sm text-slate-600">
            Create cadet captain/operator accounts and configure granular permissions for your unit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons
            disabled={(operatorsQuery.data?.length ?? 0) === 0}
            getOptions={() => ({
              fileName: 'ncc-unit-operators',
              title: 'NCC Unit Operators & Permissions',
              unitName: user?.unitName,
              sections: [
                {
                  sheetName: 'Operators',
                  heading: 'Unit Operator Accounts & RBAC Permissions',
                  columns: ['Full Name', 'Email', 'Phone', 'Status', 'Last Login', 'Permissions'],
                  rows: (operatorsQuery.data ?? []).map((op) => [
                    op.fullName,
                    op.email,
                    op.phone ?? '—',
                    op.isActive ? 'Active' : 'Disabled',
                    op.lastLoginAt ? new Date(op.lastLoginAt).toLocaleString() : 'Never',
                    op.permissions.join(', ') || 'None',
                  ]),
                },
              ],
            })}
          />
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Operator</span>
          </Button>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`rounded-md border p-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Unit Operators</CardTitle>
          <CardDescription>
            Operators only see and perform actions granted by their assigned permissions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {operatorsQuery.isLoading ? (
            <TableSkeleton rows={4} />
          ) : operatorsQuery.isError ? (
            <p className="text-sm text-red-700">Failed to load operators.</p>
          ) : (operatorsQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No operators appointed yet"
              description="Appoint a cadet captain or staff operator with custom module permissions."
              action={
                <Button onClick={openCreateDialog}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add First Operator</span>
                </Button>
              }
            />
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Unit operators table"
              className="stacked-table-region overflow-x-auto"
            >
              <table className="stacked-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th scope="col" className="py-2.5 pr-4">Operator</th>
                    <th scope="col" className="py-2.5 pr-4">Status</th>
                    <th scope="col" className="py-2.5 pr-4">Permissions</th>
                    <th scope="col" className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {operatorsQuery.data?.map((op) => (
                    <tr key={op.id}>
                      <th scope="row" className="py-3 pr-4 font-medium text-slate-900">
                        <div>{op.fullName}</div>
                        <div className="text-xs font-normal text-slate-500">{op.email}</div>
                      </th>
                      <td data-label="Status" className="py-3 pr-4">
                        <Badge variant={op.isActive ? 'success' : 'danger'}>
                          {op.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td data-label="Permissions" className="py-3 pr-4">
                        <div className="flex min-w-[12rem] max-w-md flex-wrap justify-end gap-1 sm:justify-start">
                          {op.permissions.length === 0 ? (
                            <span className="text-xs text-slate-400">None</span>
                          ) : (
                            op.permissions.map((p) => (
                              <Badge key={p} variant="neutral">
                                {p}
                              </Badge>
                            ))
                          )}
                        </div>
                      </td>
                      <td data-label="Actions" className="py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditPermsDialog(op)}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Permissions</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openResetPwdDialog(op)}
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset Password</span>
                          </Button>
                          <Button
                            size="sm"
                            variant={op.isActive ? 'destructive' : 'secondary'}
                            onClick={() =>
                              updateMutation.mutate({
                                id: op.id,
                                payload: { isActive: !op.isActive },
                              })
                            }
                          >
                            {op.isActive ? (
                              <>
                                <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Activate</span>
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Operator Dialog */}
      <dialog
        ref={createDialogRef}
        aria-labelledby="create-op-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="create-op-title" className="text-lg font-bold text-navy-950">
              Create Unit Operator
            </h2>
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => createDialogRef.current?.close()}
              className="rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit((values) =>
              createMutation.mutate({ ...values, permissionCodes: selectedPerms }),
            )}
            className="space-y-4"
            noValidate
          >
            <div>
              <label htmlFor="op-name" className="mb-1 block text-sm font-medium text-slate-800">
                Full Name *
              </label>
              <Input id="op-name" {...register('fullName')} />
              {errors.fullName && (
                <p className="mt-1 text-xs text-red-700">{errors.fullName.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="op-email" className="mb-1 block text-sm font-medium text-slate-800">
                Email Address *
              </label>
              <Input id="op-email" type="email" {...register('email')} />
              {errors.email && (
                <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="op-phone" className="mb-1 block text-sm font-medium text-slate-800">
                Phone
              </label>
              <Input id="op-phone" type="tel" {...register('phone')} />
            </div>

            <div>
              <label htmlFor="op-password" className="mb-1 block text-sm font-medium text-slate-800">
                Initial Password (min 10 chars) *
              </label>
              <Input id="op-password" type="password" {...register('password')} />
              {errors.password && (
                <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
              )}
            </div>

            <fieldset className="rounded-md border border-slate-200 p-3">
              <legend className="px-1 text-xs font-semibold uppercase text-slate-600">
                Assign Permissions
              </legend>
              <div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto pt-1 sm:grid-cols-2">
                {permissionsQuery.data?.map((perm) => (
                  <label key={perm.id} className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(perm.code)}
                      onChange={() => togglePerm(perm.code)}
                    />
                    <span>{perm.code}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => createDialogRef.current?.close()}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || createMutation.isPending}>
                Create Operator
              </Button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Edit Permissions Dialog */}
      <dialog
        ref={editPermsDialogRef}
        aria-labelledby="edit-perms-title"
        className="w-full max-w-lg rounded-lg border border-slate-200 p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 id="edit-perms-title" className="text-lg font-bold text-navy-950">
              Permissions: {activeOperator?.fullName}
            </h2>
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => editPermsDialogRef.current?.close()}
              className="rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto rounded-md border border-slate-200 p-3 sm:grid-cols-2">
            {permissionsQuery.data?.map((perm) => (
              <label key={perm.id} className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={selectedPerms.includes(perm.code)}
                  onChange={() => togglePerm(perm.code)}
                />
                <span>{perm.code}</span>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => editPermsDialogRef.current?.close()}
            >
              Cancel
            </Button>
            <Button
              disabled={updateMutation.isPending}
              onClick={() => {
                if (!activeOperator) return;
                updateMutation.mutate({
                  id: activeOperator.id,
                  payload: { permissionCodes: selectedPerms },
                });
              }}
            >
              Save Permissions
            </Button>
          </div>
        </div>
      </dialog>

      {/* Reset Password Dialog */}
      <dialog
        ref={resetPwdDialogRef}
        aria-labelledby="reset-pwd-title"
        className="w-full max-w-md rounded-lg border border-slate-200 p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 id="reset-pwd-title" className="text-lg font-bold text-navy-950">
              Reset Password: {activeOperator?.fullName}
            </h2>
            <button
              type="button"
              aria-label="Close modal"
              onClick={() => resetPwdDialogRef.current?.close()}
              className="rounded p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label htmlFor="reset-op-pwd" className="mb-1 block text-sm font-medium text-slate-800">
              New Password (min 10 chars)
            </label>
            <Input
              id="reset-op-pwd"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => resetPwdDialogRef.current?.close()}
            >
              Cancel
            </Button>
            <Button
              disabled={newPassword.length < 10 || resetPasswordMutation.isPending}
              onClick={() => {
                if (!activeOperator) return;
                resetPasswordMutation.mutate({
                  id: activeOperator.id,
                  password: newPassword,
                });
              }}
            >
              Confirm Reset
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
