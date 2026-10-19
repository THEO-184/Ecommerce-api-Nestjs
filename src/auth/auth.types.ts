import type { Request } from 'express';

export type AppRole = 'CUSTOMER' | 'ADMIN';

export interface JwtPayload {
  sub: string;
  role: AppRole;
}

export interface AuthUser {
  id: string;
  role: AppRole;
}

export type AuthedRequest = Request & { user?: AuthUser };
