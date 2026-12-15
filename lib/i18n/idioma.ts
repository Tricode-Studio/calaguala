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

/**
 * Le avisa al equipo en qué idioma contestar (comentarios de la solicitud y
 * mensaje de WhatsApp). Va siempre en español; en español no hace falta.
 */
export const MARCA_IDIOMA: Record<Idioma, string> = {
  es: '',
  en: '[Pedido hecho en la web en inglés]',
  pt: '[Pedido hecho en la web en portugués]',
};

/** Ruta interna (escrita como en español) en el idioma pedido. */
export function ruta(href: string, idioma: Idioma): string {
  if (idioma === 'es') return href;
  if (href === '/') return `/${idioma}`;
  return href.startsWith('/#') || href.startsWith('/?') ? `/${idioma}${href.slice(1)}` : `/${idioma}${href}`;
}

/** La misma página en otro idioma. */
export function rutaEnIdioma(pathname: string, idioma: Idioma): string {
  const sinIdioma = pathname.replace(/^\/(en|pt)(?=\/|$)/, '');
  // La portada prerenderizada puede llegar como «/index» (con o sin idioma): es la raíz.
  return ruta(sinIdioma.replace(/^\/index\/?$/, '') || '/', idioma);
}
