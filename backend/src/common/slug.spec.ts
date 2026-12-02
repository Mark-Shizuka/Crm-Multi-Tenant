import { slugify, uniqueSlug } from './slug';

describe('slug', () => {
  it('remove acentos e símbolos', () => {
    expect(slugify('Açaí & Cia!')).toBe('acai-cia');
  });

  it('usa um valor padrão quando não sobra nada', () => {
    expect(slugify('###')).toBe('empresa');
  });

  it('gera slugs diferentes para o mesmo nome', () => {
    expect(uniqueSlug('Acme')).not.toBe(uniqueSlug('Acme'));
    expect(uniqueSlug('Acme')).toMatch(/^acme-[0-9a-f]{6}$/);
  });
});
