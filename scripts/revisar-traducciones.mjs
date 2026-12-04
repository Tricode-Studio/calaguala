/**
 * Lista los textos PUBLICADOS en el CMS que no tienen traducción al inglés o al
 * portugués.
 * Solo lee la API pública (sin token) y no cambia nada.
 *
 *   node scripts/revisar-traducciones.mjs             lista los faltantes; falla solo si no pudo revisar
 *   node scripts/revisar-traducciones.mjs --aviso     los muestra como aviso y siempre sale con 0 (prebuild)
 *   node scripts/revisar-traducciones.mjs --estricto  falla si falta alguno o si no pudo revisar
 *
 * Lo que aparezca acá se ve en español en /en o /pt. Se agrega en
 * lib/i18n/en-contenido.json o pt-contenido.json como "español": "traducción".
 */
import { readFileSync } from 'node:fs';

const API = 'https://cms.tricode.studio/api/v1/public/calaguala';
const ESPERA_MS = 8000;
/** La API pública no devuelve más y su listado no acepta página; el sitio usa el mismo límite. */
const TOPE = 48;

const AVISO = process.argv.includes('--aviso');
const ESTRICTO = process.argv.includes('--estricto');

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
let TRADUCCIONES;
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

async function revisar() {
  TRADUCCIONES = { en: leer('en'), pt: leer('pt') };
  let total = 0;
  let errores = 0;
  const salteadas = [];
  // Se piden todas a la vez: con la API colgada, el build espera un solo timeout.
  const pedidos = Object.entries(CAMPOS).map(([coleccion, campos]) => {
    const pedido = fetch(`${API}/content-types/${coleccion}/entries?limit=${TOPE}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(ESPERA_MS),
    }).then(async (res) => ({ res, json: res.ok ? await res.json() : null }));
    pedido.catch(() => {}); // el error se informa abajo, al esperar este pedido
    return { coleccion, campos, pedido };
  });
  for (const { coleccion, campos, pedido } of pedidos) {
    try {
      const { res, json } = await pedido;
      if (res.status === 404) {
        salteadas.push(coleccion); // la colección no existe: el sitio usa sus textos locales
        continue;
      }
      if (!res.ok) {
        console.error(`${coleccion}: no se pudo leer (HTTP ${res.status})`);
        errores++;
        continue;
      }
      const entradas = json.items ?? [];
      if (entradas.length >= TOPE) {
        console.warn(`Ojo: ${coleccion} llegó al tope de ${TOPE} entradas; puede haber entradas sin revisar.\n`);
      }
      for (const entrada of entradas) {
        const datos = entrada.data ?? entrada;
        for (const campo of campos) {
          const valor = datos[campo];
          // Las listas se revisan elemento por elemento (lib/cms.ts, `lineas`, acepta texto o lista).
          for (const parte of Array.isArray(valor) ? valor : [valor]) {
            if (typeof parte !== 'string') continue;
            for (const texto of faltantes(parte)) {
              console.log(`${coleccion} › ${entrada.title ?? entrada.slug} › ${campo} [falta: ${idiomasSin(texto).join(', ')}]:\n  ${texto}\n`);
              total++;
            }
          }
        }
      }
    } catch (err) {
      console.error(`${coleccion}: no se pudo leer (${err.cause?.code ?? err.message})`);
      errores++;
    }
  }

  if (total) console.log(`${total} texto(s) sin traducción.`);
  else if (errores) console.log('No se pudo revisar todo: no se puede asegurar que no falten traducciones.');
  else if (salteadas.length) console.log('Los textos revisados en el CMS tienen traducción, con la salvedad de abajo.');
  else console.log('Todos los textos publicados tienen traducción.');
  if (salteadas.length) {
    console.log(
      `Salvedad: ${salteadas.length} colección(es) salteada(s) por 404 (${salteadas.join(', ')}). ` +
        'El sitio usa ahí sus textos locales, que no se revisaron.',
    );
  }
  if (errores) console.error(`Ojo: ${errores} colección(es) sin revisar.`);
  return { total, errores };
}

if (AVISO) {
  const linea = '='.repeat(64);
  console.log(`\n${linea}\n  AVISO DE TRADUCCIONES (en, pt): no frena el build\n${linea}\n`);
}

try {
  const { total, errores } = await revisar();
  if (!AVISO && (errores || (ESTRICTO && total))) process.exitCode = 1;
} catch (err) {
  console.error(`No se pudieron revisar las traducciones: ${err.message}`);
  if (!AVISO) process.exitCode = 1;
}

if (AVISO) console.log(`\n${'='.repeat(64)}\n`);
