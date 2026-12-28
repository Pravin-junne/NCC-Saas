import { RoleName } from '@prisma/client';

export interface AuthOperatorAssignment {
  id: string;
  batchId: string | null;
  resourceType: string | null;
  resourceId: string | null;
}

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  role: RoleName;
  unitId: string | null;
  unitName: string | null;
  unitSlug: string | null;
  permissions: Set<string>;
  operatorAssignments: AuthOperatorAssignment[];
}

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    role?: RoleName;
    unitId?: string | null;
    csrfSecret?: string;
  }
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      unitId?: string;
    }
  }
}

export {};
