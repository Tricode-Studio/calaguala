import type { MetadataRoute } from 'next';
import { IDIOMAS, ruta } from '@/lib/i18n/idioma';
import { versiones } from '@/lib/i18n/metadata';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  const paginas = [
    { href: '/', changeFrequency: 'weekly', priority: 1 },
    { href: '/reservar', changeFrequency: 'monthly', priority: 0.8 },
    { href: '/la-paloma', changeFrequency: 'monthly', priority: 0.6 },
  ] as const;
  const url = (href: string) => (href === '/' ? SITE_URL : `${SITE_URL}${href}`);
  // Cada página en cada idioma, y cada una apunta a todas las versiones.
  return paginas.flatMap(({ href, ...resto }) => {
    const alternates = {
      languages: Object.fromEntries(Object.entries(versiones(href)).map(([codigo, r]) => [codigo, url(r)])),
    };
    return IDIOMAS.map((idioma) => ({ url: url(ruta(href, idioma)), alternates, ...resto }));
  });
}
