/**
 * El sitio está en dos idiomas: español en las rutas de siempre e inglés bajo
 * `/en`. Funciones puras, sirven en servidor y navegador.
 */
export type Idioma = 'es' | 'en';

/** Ruta interna (escrita como en español) en el idioma pedido. */
export function ruta(href: string, idioma: Idioma): string {
  if (idioma === 'es') return href;
  if (href === '/') return '/en';
  return href.startsWith('/#') || href.startsWith('/?') ? `/en${href.slice(1)}` : `/en${href}`;
}

/** La misma página en el otro idioma. */
export function rutaEnOtroIdioma(pathname: string, idioma: Idioma): string {
  if (idioma === 'es') return ruta(pathname, 'en');
  return pathname.replace(/^\/en(?=\/|$)/, '') || '/';
}
