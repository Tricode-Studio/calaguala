import type { Idioma } from './i18n/idioma';

const LOCALE: Record<Idioma, string> = { es: 'es-UY', en: 'en-US', pt: 'pt-BR' };

/** Fuera del español sale «UYU»: un «$» solo se confunde con dólares (o reales). */
export const formatoPesos = (n: number, idioma: Idioma = 'es') =>
  new Intl.NumberFormat(LOCALE[idioma], { style: 'currency', currency: 'UYU', maximumFractionDigits: 0 }).format(n);
