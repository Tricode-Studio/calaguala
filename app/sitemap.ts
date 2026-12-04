import type { MetadataRoute } from 'next';
import { ruta } from '@/lib/i18n/idioma';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  const paginas = [
    { href: '/', changeFrequency: 'weekly', priority: 1 },
    { href: '/reservar', changeFrequency: 'monthly', priority: 0.8 },
    { href: '/la-paloma', changeFrequency: 'monthly', priority: 0.6 },
  ] as const;
  const url = (href: string) => (href === '/' ? SITE_URL : `${SITE_URL}${href}`);
  // Cada página en los dos idiomas, y cada una apunta a ambas versiones.
  return paginas.flatMap(({ href, ...resto }) => {
    const alternates = { languages: { 'es-UY': url(href), en: url(ruta(href, 'en')) } };
    return (['es', 'en'] as const).map((idioma) => ({ url: url(ruta(href, idioma)), alternates, ...resto }));
  });
}
