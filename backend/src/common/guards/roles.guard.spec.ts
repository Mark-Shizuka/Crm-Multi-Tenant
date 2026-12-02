import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

class Dummy {
  @Roles('ADMIN', 'OWNER')
  adminOnly() {}

  open() {}
}

function contextFor(handler: () => void, role?: string): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => Dummy,
    switchToHttp: () => ({ getRequest: () => ({ user: role ? { role } : undefined }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('libera rotas sem @Roles para qualquer usuário autenticado', () => {
    expect(guard.canActivate(contextFor(Dummy.prototype.open, 'MEMBER'))).toBe(true);
  });

  it('permite papéis autorizados', () => {
    expect(guard.canActivate(contextFor(Dummy.prototype.adminOnly, 'ADMIN'))).toBe(true);
    expect(guard.canActivate(contextFor(Dummy.prototype.adminOnly, 'OWNER'))).toBe(true);
  });

  it('bloqueia MEMBER em rota restrita', () => {
    expect(guard.canActivate(contextFor(Dummy.prototype.adminOnly, 'MEMBER'))).toBe(false);
  });

  it('bloqueia quando não há usuário', () => {
    expect(guard.canActivate(contextFor(Dummy.prototype.adminOnly))).toBe(false);
  });
});
