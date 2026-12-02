import { SetMetadata } from '@nestjs/common';
import { RoleName } from '../types';

export const ROLES_KEY = 'roles';

/** Restringe a rota aos papéis informados. Sem o decorator, qualquer usuário autenticado acessa. */
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);
