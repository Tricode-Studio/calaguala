/**
 * El sitio está en tres idiomas: español en las rutas de siempre, inglés bajo
 * `/en` y portugués (de Brasil) bajo `/pt`. Funciones puras, sirven en servidor
 * y navegador.
 */
export const IDIOMAS = ['es', 'en', 'pt'] as const;
export type Idioma = (typeof IDIOMAS)[number];

/** Valor de `lang` / `hreflang`. */
export const CODIGO: Record<Idioma, string> = { es: 'es-UY', en: 'en', pt: 'pt-BR' };

/** Cómo se llama cada idioma, escrito en ese idioma. */
export const NOMBRE: Record<Idioma, string> = { es: 'Español', en: 'English', pt: 'Português' };

export const esIdioma = (v: unknown): v is Idioma => IDIOMAS.includes(v as Idioma);

/** Ruta interna (escrita como en español) en el idioma pedido. */
export function ruta(href: string, idioma: Idioma): string {
  if (idioma === 'es') return href;
  if (href === '/') return `/${idioma}`;
  return href.startsWith('/#') || href.startsWith('/?') ? `/${idioma}${href.slice(1)}` : `/${idioma}${href}`;
}

/** La misma página en otro idioma. */
export function rutaEnIdioma(pathname: string, idioma: Idioma): string {
  return ruta(pathname.replace(/^\/(en|pt)(?=\/|$)/, '') || '/', idioma);
}
