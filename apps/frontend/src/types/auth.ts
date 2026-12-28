export type RoleName = 'SUPER_ADMIN' | 'ADMIN' | 'OPERATOR';

export interface OperatorAssignment {
  id: string;
  batchId: string | null;
  resourceType: string | null;
  resourceId: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: RoleName;
  unitId: string | null;
  unitName: string | null;
  unitSlug: string | null;
  permissions: string[];
  operatorAssignments: OperatorAssignment[];
}
