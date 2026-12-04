/**
 * Traducción del contenido editable (CMS o lib/data.ts).
 *
 * El CMS guarda solo español. Las traducciones viven en `en-contenido.json` y
 * `pt-contenido.json`, emparejadas por el TEXTO español: si alguien cambia un
 * texto en el CMS, las otras versiones muestran el texto nuevo en español hasta
 * que se agregue su traducción (`node scripts/revisar-traducciones.mjs` las lista).
 *
 * Se traduce al armar la página; lib/cms.ts sigue devolviendo español. Nunca se
 * traducen slugs, ids, íconos ni tipos: el código depende de ellos.
 */
import type {
  Alojamiento,
  BloqueLaPaloma,
  Extensiones,
  LaPaloma,
  LandingConfig,
  PreguntaFrecuente,
  Recomendacion,
  SeccionId,
} from '../types';
import en from './en-contenido.json';
import type { Idioma } from './idioma';
import pt from './pt-contenido.json';

/** Misma normalización que scripts/revisar-traducciones.mjs. */
function clave(s: string): string {
  return s
    .replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

type Traductor = (texto: string) => string;

function crearTraductor(traducciones: Record<string, string>): Traductor {
  const mapa = new Map(Object.entries(traducciones));
  const buscar = (s: string) => mapa.get(clave(s));

  /** La traducción, o el mismo texto si todavía no la tiene. */
  return (texto) => {
    const entero = buscar(texto);
    if (entero !== undefined) return entero;
    // Texto de varios párrafos: se traduce cada uno por separado.
    if (/<[a-z][\s\S]*>/i.test(texto)) {
      return texto.replace(
        /<(p|li|h[1-6])(\s[^>]*)?>([\s\S]*?)<\/\1>/gi,
        (todo, tag: string, attrs: string | undefined, dentro: string) => {
          const traducido = buscar(dentro);
          return traducido === undefined ? todo : `<${tag}${attrs ?? ''}>${traducido}</${tag}>`;
        },
      );
    }
    return texto
      .split(/(\r?\n)/)
      .map((parte) => buscar(parte) ?? parte)
      .join('');
  };
}

const TRADUCTORES: Record<Exclude<Idioma, 'es'>, Traductor> = { en: crearTraductor(en), pt: crearTraductor(pt) };

const opc = (t: Traductor, s: string | undefined) => (s === undefined ? undefined : t(s));

export function traducirConfig(c: LandingConfig, idioma: Idioma): LandingConfig {
  if (idioma === 'es') return c;
  const t = TRADUCTORES[idioma];
  return {
    ...c,
    heroConfig: {
      ...c.heroConfig,
      titulo: t(c.heroConfig.titulo),
      subtitulo: t(c.heroConfig.subtitulo),
      botonPrincipal: t(c.heroConfig.botonPrincipal),
      botonSecundario: t(c.heroConfig.botonSecundario),
    },
    introduccion: { ...c.introduccion, texto: t(c.introduccion.texto) },
    ubicacion: {
      ...c.ubicacion,
      direccion: t(c.ubicacion.direccion),
      texto: t(c.ubicacion.texto),
      botonMapa: t(c.ubicacion.botonMapa),
    },
    instalaciones: {
      items: c.instalaciones.items.map((i) => ({ ...i, titulo: t(i.titulo), descripcion: t(i.descripcion) })),
    },
    reservasInfo: {
      textoExplicativo: t(c.reservasInfo.textoExplicativo),
      avisoSolicitud: t(c.reservasInfo.avisoSolicitud),
      boton: t(c.reservasInfo.boton),
      pasos: c.reservasInfo.pasos.map(t),
    },
    informacionPractica: {
      checkIn: t(c.informacionPractica.checkIn),
      checkOut: t(c.informacionPractica.checkOut),
      queTraer: c.informacionPractica.queTraer.map(t),
      normas: c.informacionPractica.normas.map(t),
    },
    contacto: { ...c.contacto, mensajeFinal: t(c.contacto.mensajeFinal) },
    seoGlobal: {
      ...c.seoGlobal,
      metaTitle: t(c.seoGlobal.metaTitle),
      metaDescription: t(c.seoGlobal.metaDescription),
    },
  };
}

export function traducirAlojamientos(lista: Alojamiento[], idioma: Idioma): Alojamiento[] {
  if (idioma === 'es') return lista;
  const t = TRADUCTORES[idioma];
  return lista.map((a) => ({
    ...a,
    nombre: t(a.nombre),
    descripcion: t(a.descripcion),
    etiquetaCapacidad: opc(t, a.etiquetaCapacidad),
    variantes: a.variantes?.map((v) => ({ ...v, nombre: t(v.nombre) })),
    caracteristicas: a.caracteristicas.map(t),
    incluye: a.incluye.map(t),
    precioUnidad: t(a.precioUnidad),
  }));
}

export function traducirPreguntas(lista: PreguntaFrecuente[], idioma: Idioma): PreguntaFrecuente[] {
  if (idioma === 'es') return lista;
  const t = TRADUCTORES[idioma];
  return lista.map((p) => ({ ...p, pregunta: t(p.pregunta), respuesta: t(p.respuesta) }));
}

export function traducirRecomendaciones(lista: Recomendacion[], idioma: Idioma): Recomendacion[] {
  if (idioma === 'es') return lista;
  const t = TRADUCTORES[idioma];
  return lista.map((r) => ({ ...r, nombre: t(r.nombre), descripcion: t(r.descripcion) }));
}

export function traducirExtensiones(x: Extensiones, idioma: Idioma): Extensiones {
  if (idioma === 'es') return x;
  const t = TRADUCTORES[idioma];
  const secciones = Object.fromEntries(
    Object.entries(x.secciones).map(([id, s]) => [id, { titulo: t(s.titulo), bajada: opc(t, s.bajada) }]),
  ) as Record<SeccionId, { titulo: string; bajada?: string }>;
  return {
    ...x,
    secciones,
    experiencias: x.experiencias.map((e) => ({
      ...e,
      titulo: t(e.titulo),
      descripcion: t(e.descripcion),
      detalles: e.detalles.map(t),
    })),
    altFotos: Object.fromEntries(Object.entries(x.altFotos).map(([url, alt]) => [url, t(alt)])),
    tiempoRespuesta: t(x.tiempoRespuesta),
    reservar: { titulo: t(x.reservar.titulo), bajada: t(x.reservar.bajada) },
  };
}

export function traducirLaPaloma(p: LaPaloma, idioma: Idioma): LaPaloma {
  if (idioma === 'es') return p;
  const t = TRADUCTORES[idioma];
  const bloque = <B extends BloqueLaPaloma>(b: B): B => ({ ...b, titulo: t(b.titulo), texto: t(b.texto) });
  return {
    seo: { titulo: t(p.seo.titulo), descripcion: t(p.seo.descripcion) },
    hero: { ...p.hero, titulo: t(p.hero.titulo), bajada: t(p.hero.bajada), entrada: t(p.hero.entrada) },
    playas: {
      titulo: t(p.playas.titulo),
      intro: t(p.playas.intro),
      items: p.playas.items.map((i) => ({ ...i, nombre: t(i.nombre), texto: t(i.texto), distancia: opc(t, i.distancia) })),
    },
    naturaleza: {
      titulo: t(p.naturaleza.titulo),
      destacado: bloque(p.naturaleza.destacado),
      secundarios: p.naturaleza.secundarios.map(bloque),
    },
    experiencias: p.experiencias.map((e) => ({ ...e, titulo: t(e.titulo), texto: t(e.texto) })),
    faro: { ...bloque(p.faro), cta: t(p.faro.cta) },
    puerto: p.puerto.map(bloque),
    dia: { titulo: t(p.dia.titulo), momentos: p.dia.momentos.map((m) => ({ momento: t(m.momento), texto: t(m.texto) })) },
    cierre: { ...p.cierre, titulo: t(p.cierre.titulo), texto: t(p.cierre.texto), cta: t(p.cierre.cta) },
  };
}
