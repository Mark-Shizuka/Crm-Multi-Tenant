import { canCreate, serializableLimits } from './plans';

describe('plans', () => {
  it('FREE bloqueia ao atingir o limite de clientes', () => {
    expect(canCreate('FREE', 'customers', 9)).toBe(true);
    expect(canCreate('FREE', 'customers', 10)).toBe(false);
  });

  it('FREE bloqueia ao atingir o limite de usuários', () => {
    expect(canCreate('FREE', 'users', 2)).toBe(true);
    expect(canCreate('FREE', 'users', 3)).toBe(false);
  });

  it('PRO não limita clientes', () => {
    expect(canCreate('PRO', 'customers', 1_000_000)).toBe(true);
  });

  it('serializa "ilimitado" como null', () => {
    expect(serializableLimits('PRO').customers).toBeNull();
    expect(serializableLimits('FREE').customers).toBe(10);
  });
});
