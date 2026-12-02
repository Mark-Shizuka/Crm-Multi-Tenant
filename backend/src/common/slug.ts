import { randomBytes } from 'crypto';

/** "Açaí & Cia!" -> "acai-cia" */
export function slugify(input: string): string {
  const base = input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'empresa';
}

/** Slug com sufixo aleatório para evitar colisão entre empresas com o mesmo nome. */
export function uniqueSlug(input: string): string {
  return `${slugify(input)}-${randomBytes(3).toString('hex')}`;
}
