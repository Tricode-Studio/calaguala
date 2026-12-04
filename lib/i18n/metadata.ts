/** Título, descripción, canonical y versiones por idioma de cada página. */
import type { Metadata } from 'next';
import { getLaPaloma, getLandingConfig } from '../cms';
import { CODIGO, IDIOMAS, ruta, type Idioma } from './idioma';
import { traducirConfig, traducirLaPaloma } from './traducir';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

const SITIO = {
  es: {
    locale: 'es_UY',
    altImagen: 'Calaguala, camping y glamping en La Paloma',
    palabras: [
      'camping La Paloma',
      'glamping La Paloma Uruguay',
      'camping cerca de Playa Anaconda',
      'alojamiento La Paloma Rocha',
      'camping frente al mar Uruguay',
    ],
    reservar: {
      titulo: 'Solicitá tu reserva en La Paloma',
      descripcion:
        'Consultá disponibilidad de camping y glamping en La Paloma, a pasos de Playa Anaconda, y enviá tu solicitud de reserva. El equipo la revisa y te confirma.',
    },
  },
  en: {
    locale: 'en_US',
    altImagen: 'Calaguala, camping and glamping in La Paloma',
    palabras: [
      'camping La Paloma Uruguay',
      'glamping Uruguay',
      'camping near Playa Anaconda',
      'where to stay in La Paloma Rocha',
      'beach camping Uruguay',
    ],
    reservar: {
      titulo: 'Request a booking in La Paloma',
      descripcion:
        'Check camping and glamping availability in La Paloma, steps from Playa Anaconda, and send your booking request. Our team will review it and get back to you to confirm.',
    },
  },
  pt: {
    locale: 'pt_BR',
    altImagen: 'Calaguala, camping e glamping em La Paloma',
    palabras: [
      'camping La Paloma Uruguai',
      'glamping Uruguai',
      'camping perto da Playa Anaconda',
      'onde ficar em La Paloma Rocha',
      'camping na praia no Uruguai',
    ],
    reservar: {
      titulo: 'Solicite sua reserva em La Paloma',
      descripcion:
        'Consulte a disponibilidade de camping e glamping em La Paloma, a poucos passos da Playa Anaconda, e envie sua solicitação de reserva. Nossa equipe analisa e responde para confirmar.',
    },
  },
} as const;

/** hreflang → ruta, para una página (`href` es la ruta en español). */
export const versiones = (href: string): Record<string, string> => ({
  ...Object.fromEntries(IDIOMAS.map((i) => [CODIGO[i], ruta(href, i)])),
  'x-default': href,
});

/** Canonical y hreflang de todas las versiones. */
function alternativas(href: string, idioma: Idioma): Metadata['alternates'] {
  return {
    canonical: ruta(href, idioma),
    languages: versiones(href),
  };
}

// openGraph de una página reemplaza entero al del layout (no se fusiona).
function openGraph(href: string, idioma: Idioma, title: string, description: string, imagen?: { url: string; alt: string }) {
  const s = SITIO[idioma];
  return {
    type: 'website' as const,
    locale: s.locale,
    alternateLocale: IDIOMAS.filter((i) => i !== idioma).map((i) => SITIO[i].locale),
    siteName: 'Calaguala',
    url: ruta(href, idioma),
    title,
    description,
    ...(imagen ? { images: [imagen] } : {}),
  };
}

const imagenSitio = (url: string, idioma: Idioma) => ({ url, width: 1200, height: 630, alt: SITIO[idioma].altImagen });

export async function metadataSitio(idioma: Idioma): Promise<Metadata> {
  if (!process.env.NEXT_PUBLIC_SITE_URL && process.env.NODE_ENV === 'production') {
    console.warn('[layout] NEXT_PUBLIC_SITE_URL no está definida: canonical/Open Graph usan http://localhost:3000.');
  }
  const { seoGlobal } = traducirConfig(await getLandingConfig(), idioma);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: seoGlobal.metaTitle, template: '%s · Calaguala' },
    description: seoGlobal.metaDescription,
    keywords: [...SITIO[idioma].palabras],
    alternates: alternativas('/', idioma),
    openGraph: openGraph('/', idioma, seoGlobal.metaTitle, seoGlobal.metaDescription, imagenSitio(seoGlobal.ogImage, idioma)),
    twitter: { card: 'summary_large_image' },
  };
}

export async function metadataReservar(idioma: Idioma): Promise<Metadata> {
  const { seoGlobal } = await getLandingConfig();
  const { titulo, descripcion } = SITIO[idioma].reservar;
  return {
    title: titulo,
    description: descripcion,
    alternates: alternativas('/reservar', idioma),
    openGraph: openGraph('/reservar', idioma, `${titulo} · Calaguala`, descripcion, imagenSitio(seoGlobal.ogImage, idioma)),
  };
}

export async function metadataLaPaloma(idioma: Idioma): Promise<Metadata> {
  const { seo, hero } = traducirLaPaloma(await getLaPaloma(), idioma);
  return {
    title: seo.titulo,
    description: seo.descripcion,
    alternates: alternativas('/la-paloma', idioma),
    openGraph: openGraph(
      '/la-paloma',
      idioma,
      `${seo.titulo} · Calaguala`,
      seo.descripcion,
      hero.foto ? { url: hero.foto, alt: hero.titulo } : undefined,
    ),
  };
}
