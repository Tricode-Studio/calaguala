#!/usr/bin/env node
/**
 * Agrega al perfil del espacio "calaguala" la colección «Precios por fecha»
 * (`tarifas`), que el sitio usa para mostrar el precio según los días elegidos.
 * No carga ninguna tarifa: los precios los carga el cliente en el CMS.
 *
 * Por defecto es DRY-RUN (no escribe nada).
 *
 *   TRICODE_TOKEN=... node scripts/perfil-tarifas.mjs              (dry-run)
 *   TRICODE_TOKEN=... node scripts/perfil-tarifas.mjs --aplicar    (aplica)
 *   node scripts/perfil-tarifas.mjs --desde-archivo perfil.json    (dry-run offline)
 *
 * Para volver atrás: node scripts/perfil-cms.mjs --restaurar <respaldo.json>
 * Node 18+, sin dependencias. El token va SOLO por TRICODE_TOKEN y nunca se imprime.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ErrorApi, api, confirmar, leerArgs, paginaCustom, perfilDe, sello } from './perfil-la-paloma.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIR_RESPALDO_DEFECTO = resolve(AQUI, '..', '..', '_respaldo-perfil-cms');
const MAX_PAGINAS = 20;

export const TARIFAS = {
  slug: 'tarifas',
  label: 'Precios por fecha',
  singularLabel: 'precio por fecha',
  description: 'Precios de cada alojamiento para temporadas o fechas puntuales. Fuera de esas fechas vale el precio de «Alojamientos».',
  group: 'comercial',
  template: 'SHOWCASE',
  icon: 'tag',
  codePrefix: 'TAR',
  titleField: 'nombre',
  campos: [
    { key: 'nombre', label: 'Nombre', type: 'text', required: true, help: 'Para reconocerlo. Ej.: «Carpa · Enero».' },
    {
      key: 'alojamiento',
      label: 'Alojamiento',
      type: 'relation',
      required: true,
      relation: {
        targetResourceKey: 'custom:alojamientos',
        targetContentTypeSlug: 'alojamientos',
        labelField: 'nombre',
        onTargetDelete: 'restrict',
      },
    },
    { key: 'desde', label: 'Desde (primera noche)', type: 'date', required: true },
    { key: 'hasta', label: 'Hasta (última noche incluida)', type: 'date', required: true, help: 'Para todo enero: desde 1/1 hasta 31/1. Si dos rangos se pisan, vale el más corto.' },
    { key: 'precio', label: 'Precio por noche', type: 'number', help: 'En pesos. En la parcela es el precio de 1 persona.' },
    { key: 'preciopareja', label: 'Precio por noche para 2 personas', type: 'number', help: 'Parcela: completalo siempre (si falta, a 2 personas les sale «Tarifa a consultar»). En los glamping dejalo vacío.' },
  ],
};

/** Agrega la página en una COPIA del perfil. Idempotente. */
export function fusionarPerfil(perfil) {
  const sin = (errores) => ({ perfil, cambios: [], errores });
  const paginas = perfil.customPages;
  if (!Array.isArray(paginas)) return sin(['El perfil no tiene customPages.']);
  const tiene = (slug) => paginas.some((p) => p?.slug === slug || p?.dataSchema?.contentTypeSlug === slug);
  if (tiene(TARIFAS.slug)) return { perfil, cambios: [], errores: [] };
  if (!tiene('alojamientos')) return sin(['El perfil no tiene la colección «alojamientos».']);
  if (paginas.length >= MAX_PAGINAS) return sin([`El CMS admite máximo ${MAX_PAGINAS} páginas custom y ya hay ${paginas.length}.`]);

  const nuevo = structuredClone(perfil);
  const orden = paginas.reduce((m, p) => Math.max(m, Number.isFinite(p.order) ? p.order : -1), -1) + 1;
  nuevo.customPages.push(paginaCustom(TARIFAS, orden));
  return { perfil: nuevo, cambios: [`nueva colección «${TARIFAS.label}» (${TARIFAS.slug})`], errores: [] };
}

async function principal() {
  const args = leerArgs(process.argv.slice(2));
  const slug = args.slug ?? 'calaguala';
  const base = (process.env.TRICODE_API_BASE ?? 'https://cms.tricode.studio/api/v1').replace(/\/+$/, '');
  const token = process.env.TRICODE_TOKEN;
  const ruta = `/tenants/${encodeURIComponent(slug)}/workspace-profile`;

  let actual;
  if (args['desde-archivo']) {
    if (args.aplicar) throw new ErrorApi('--desde-archivo solo sirve para dry-run.');
    actual = perfilDe(JSON.parse(readFileSync(args['desde-archivo'], 'utf8')));
  } else {
    if (!token) throw new ErrorApi('Falta la variable de entorno TRICODE_TOKEN.');
    actual = perfilDe(await api(base, token, ruta));
  }

  const res = fusionarPerfil(actual);
  console.log(`Espacio: ${slug}   API: ${base}`);
  console.log(args.aplicar ? 'Modo: APLICAR' : 'Modo: dry-run (no se escribe nada; usá --aplicar para aplicar)');
  if (res.errores.length) {
    for (const e of res.errores) console.error(`  ✗ ${e}`);
    process.exitCode = 1;
    return;
  }
  if (!res.cambios.length) return console.log('Sin cambios: la colección ya existe.');
  for (const c of res.cambios) console.log(`  + ${c}`);
  if (!args.aplicar) return;
  if (!(await confirmar('\nSe va a modificar el perfil del CMS.', args.si))) return console.log('Cancelado. No se escribió nada.');

  const dir = process.env.TRICODE_BACKUP_DIR ?? DIR_RESPALDO_DEFECTO;
  mkdirSync(dir, { recursive: true });
  const archivo = join(dir, `perfil-${slug}-${sello()}-tarifas.json`);
  writeFileSync(archivo, JSON.stringify(actual, null, 2), 'utf8');
  console.log(`Respaldo guardado en: ${archivo}`);
  const restaurar = `Restaurar: node scripts/perfil-cms.mjs --restaurar "${archivo}"`;

  const releido = perfilDe(await api(base, token, ruta));
  if (JSON.stringify(releido) !== JSON.stringify(actual)) {
    throw new ErrorApi('El perfil cambió en el CMS desde que lo leí. No se escribió nada. Volvé a correr el script.');
  }
  await api(base, token, ruta, { metodo: 'PUT', json: { profile: res.perfil } });
  const guardado = perfilDe(await api(base, token, ruta));
  const pagina = guardado.customPages?.find((p) => p?.slug === TARIFAS.slug);
  const faltan = TARIFAS.campos.filter((c) => !pagina?.dataSchema?.fields?.some((f) => f.key === c.key)).map((c) => c.key);
  if (faltan.length) throw new ErrorApi(`El CMS no guardó los campos: ${faltan.join(', ')}. ${restaurar}`);
  console.log('Perfil guardado y verificado. Ya se pueden cargar los precios en «Precios por fecha».');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((err) => {
    console.error(err instanceof ErrorApi ? err.message : `Error: ${err.message}`);
    process.exitCode = 1;
  });
}
