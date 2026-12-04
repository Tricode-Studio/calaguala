/**
 * Lista los textos PUBLICADOS en el CMS que no tienen traducción al inglés o al
 * portugués.
 * Solo lee la API pública (sin token) y no cambia nada.
 *
 *   node scripts/revisar-traducciones.mjs
 *
 * Lo que aparezca acá se ve en español en /en o /pt. Se agrega en
 * lib/i18n/en-contenido.json o pt-contenido.json como "español": "traducción".
 */
import { readFileSync } from 'node:fs';

const API = 'https://cms.tricode.studio/api/v1/public/calaguala';

/** Campos de texto que el sitio muestra, por colección. */
const CAMPOS = {
  portada: [
    'titulo', 'subtitulo', 'introtexto', 'metatitle', 'metadescription', 'herobotonprincipal', 'herobotonsecundario',
    'introtitulo', 'alojamientotitulo', 'alojamientobajada', 'espaciostitulo', 'espaciosbajada', 'experienciastitulo',
    'experienciasbajada', 'descubrirtitulo', 'descubrirbajada', 'reservastitulo', 'reservasboton', 'reservaspasos',
    'infopracticatitulo', 'faqtitulo', 'reservartitulo', 'reservarbajada',
  ],
  'informacion-huespedes': ['checkin', 'checkout', 'quetraer', 'normas', 'reservastexto', 'avisosolicitud', 'tiemporespuesta'],
  'ubicacion-contacto': ['direccion', 'ubicaciontitulo', 'ubicacionbajada', 'ubicaciontexto', 'ubicacionboton', 'mensajefinal'],
  instalaciones: ['titulo', 'descripcion'],
  experiencias: ['titulo', 'descripcion', 'detalles'],
  'recomendaciones-la-paloma': ['nombre', 'descripcion'],
  'preguntas-frecuentes': ['pregunta', 'respuesta'],
  alojamientos: ['nombre', 'descripcion', 'etiquetacapacidad', 'preciounidad', 'caracteristicas', 'incluye'],
  unidades: ['nombre'],
  'la-paloma-pagina': [
    'seotitulo', 'seodescripcion', 'herotitulo', 'herobajada', 'heroentrada', 'playastitulo', 'playasintro',
    'naturalezatitulo', 'lagunatitulo', 'lagunatexto', 'farotitulo', 'farotexto', 'farocta', 'puerto1titulo',
    'puerto1texto', 'puerto2titulo', 'puerto2texto', 'diatitulo', 'diamanana', 'diamediodia', 'diatarde',
    'diaatardecer', 'cierretitulo', 'cierretexto', 'cierrecta',
  ],
  'la-paloma-playas': ['nombre', 'texto', 'distancia'],
  'la-paloma-naturaleza': ['titulo', 'texto'],
  'la-paloma-experiencias': ['titulo', 'texto'],
};

/** Misma normalización que lib/i18n/traducir.ts. */
const clave = (s) =>
  s
    .replace(/<\/(p|div|li|h[1-6])>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

const leer = (idioma) => JSON.parse(readFileSync(new URL(`../lib/i18n/${idioma}-contenido.json`, import.meta.url), 'utf8'));
const TRADUCCIONES = { en: leer('en'), pt: leer('pt') };
const idiomasSin = (s) => Object.keys(TRADUCCIONES).filter((i) => !Object.hasOwn(TRADUCCIONES[i], clave(s)));
const tiene = (s) => idiomasSin(s).length === 0;

/** Partes de un valor sin traducir (entero, o párrafo por párrafo / línea por línea). */
function faltantes(valor) {
  if (!clave(valor) || tiene(valor)) return [];
  const partes = /<[a-z][\s\S]*>/i.test(valor)
    ? [...valor.matchAll(/<(p|li|h[1-6])(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map((m) => m[2])
    : valor.split(/\r?\n/);
  return (partes.length ? partes : [valor]).filter((p) => clave(p) && !tiene(p)).map(clave);
}

let total = 0;
let errores = 0;
for (const [coleccion, campos] of Object.entries(CAMPOS)) {
  const res = await fetch(`${API}/content-types/${coleccion}/entries?limit=48`, { headers: { Accept: 'application/json' } });
  if (res.status === 404) continue; // la colección no existe: el sitio usa sus textos locales
  if (!res.ok) {
    console.error(`${coleccion}: no se pudo leer (HTTP ${res.status})`);
    errores++;
    continue;
  }
  const json = await res.json();
  for (const entrada of json.items ?? []) {
    const datos = entrada.data ?? entrada;
    for (const campo of campos) {
      const valor = datos[campo];
      if (typeof valor !== 'string') continue;
      for (const texto of faltantes(valor)) {
        console.log(`${coleccion} › ${entrada.title ?? entrada.slug} › ${campo} [falta: ${idiomasSin(texto).join(', ')}]:\n  ${texto}\n`);
        total++;
      }
    }
  }
}

console.log(total ? `${total} texto(s) sin traducción.` : 'Todos los textos publicados tienen traducción.');
if (errores) {
  console.error(`Ojo: ${errores} colección(es) sin revisar.`);
  process.exitCode = 1;
}
