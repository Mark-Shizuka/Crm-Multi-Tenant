export type RoleName = 'OWNER' | 'ADMIN' | 'MEMBER';
export type PlanName = 'FREE' | 'PRO';

/** Usuário autenticado, anexado a `req.user` pelo JwtStrategy. */
export interface AuthUser {
  userId: string;
  tenantId: string;
  role: RoleName;
  email: string;
}

export interface JwtPayload {
  sub: string;
  tenantId: string;
  role: RoleName;
}
