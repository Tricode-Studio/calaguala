import type { Idioma } from './i18n/idioma';

/** En inglés sale «UYU 1,100»: un «$» solo se confunde con dólares. */
export const formatoPesos = (n: number, idioma: Idioma = 'es') =>
  new Intl.NumberFormat(idioma === 'en' ? 'en-US' : 'es-UY', { style: 'currency', currency: 'UYU', maximumFractionDigits: 0 }).format(n);
