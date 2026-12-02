import { PlanName } from './types';

export type LimitedResource = 'customers' | 'users';

/** Limites por plano. PRO é "ilimitado" para clientes. */
export const PLAN_LIMITS: Record<PlanName, Record<LimitedResource, number>> = {
  FREE: { customers: 10, users: 3 },
  PRO: { customers: Number.POSITIVE_INFINITY, users: 25 },
};

/** Retorna true se ainda dá para criar mais um registro do recurso no plano. */
export function canCreate(plan: PlanName, resource: LimitedResource, currentCount: number): boolean {
  return currentCount < PLAN_LIMITS[plan][resource];
}

/** Versão serializável em JSON (Infinity vira null = ilimitado). */
export function serializableLimits(plan: PlanName): Record<LimitedResource, number | null> {
  const limits = PLAN_LIMITS[plan];
  return {
    customers: Number.isFinite(limits.customers) ? limits.customers : null,
    users: Number.isFinite(limits.users) ? limits.users : null,
  };
}
