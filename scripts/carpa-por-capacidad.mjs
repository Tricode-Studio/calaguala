#!/usr/bin/env node
/**
 * Separa «Espacio para carpa» en una ficha de Alojamientos por cantidad de
 * personas (1, 2, 3 y 4), cada una con su propio precio por noche, y mueve a la
 * ficha de 2 personas los precios de pareja que ya están cargados en
 * «Precios por fecha». Así no hay que cargar nada a mano de lo que ya existe.
 *
 * Qué hace:
 *   1. Renombra la ficha actual a «Espacio para carpa · 1 persona» (misma
 *      dirección, mismo id: las reservas y precios que ya apuntan a ella siguen
 *      funcionando).
 *   2. Crea «· 2 personas», «· 3 personas» y «· 4 personas» copiando descripción,
 *      fotos, características, qué incluye y cupos de la ficha actual.
 *      La de 2 personas se crea PUBLICADA (ya tiene precios para mostrar). La
 *      de 3 y la de 4 se crean como BORRADOR: no se ven en el sitio hasta que se
 *      carguen sus precios y se publiquen (con --publicar-todas salen publicadas).
 *   3. Por cada «Precio por fecha» de la parcela que tenga precio de pareja,
 *      crea el equivalente para la ficha de 2 personas (precio = el de la pareja)
 *      y le borra el precio de pareja al original.
 *
 * El precio de cada ficha es el TOTAL por noche de ese grupo, no por persona.
 *
 * Es idempotente: si lo corrés dos veces, la segunda no duplica nada.
 * Por defecto es DRY-RUN (no escribe nada).
 *
 *   $env:TRICODE_TOKEN="..."; node scripts/carpa-por-capacidad.mjs              (dry-run)
 *   $env:TRICODE_TOKEN="..."; node scripts/carpa-por-capacidad.mjs --aplicar    (aplica)
 *   node scripts/carpa-por-capacidad.mjs --desde-archivo estado.json            (dry-run offline)
 *
 * `estado.json` tiene la forma { "alojamientos": [...], "tarifas": [...] } con
 * las entradas tal como las devuelve la API.
 *
 * Opciones: --slug <espacio> (por defecto calaguala), --publicar-todas, --si
 * (no pregunta confirmación). Variables: TRICODE_TOKEN (obligatoria para
 * aplicar), TRICODE_API_BASE, TRICODE_BACKUP_DIR.
 *
 * Node 18+, sin dependencias. El token va SOLO por TRICODE_TOKEN y nunca se imprime.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ErrorApi, api, confirmar, leerArgs, sello } from './perfil-la-paloma.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const DIR_RESPALDO_DEFECTO = resolve(AQUI, '..', '..', '_respaldo-perfil-cms');
const BASE_SLUG = 'espacio-para-carpa';
const NOMBRE_BASE = 'Espacio para carpa';
const GRUPOS = [2, 3, 4];
const POR_PAGINA = 100;
const MAX_PAGINAS = 50;

const nombreDe = (n) => `${NOMBRE_BASE} · ${n} ${n === 1 ? 'persona' : 'personas'}`;
const slugDe = (n) => `${BASE_SLUG}-${n}-${n === 1 ? 'persona' : 'personas'}`;
const esNumero = (v) => typeof v === 'number' && Number.isFinite(v);
const dataDe = (e) => e?.data ?? {};

/**
 * Calcula qué hay que hacer a partir del estado actual. Función pura (sin red).
 * Devuelve { errores, pasos } donde cada paso describe una escritura.
 */
export function planificar({ alojamientos, tarifas }, { publicarTodas = false } = {}) {
  const errores = [];
  const pasos = [];

  const base =
    alojamientos.find((a) => a.slug === BASE_SLUG) ??
    alojamientos.find((a) => dataDe(a).tipo === 'carpa' && dataDe(a).capacidad === 1);
  if (!base) {
    return { errores: [`No encuentro la ficha «${NOMBRE_BASE}» en Alojamientos (slug «${BASE_SLUG}»).`], pasos };
  }

  const tarifasBase = tarifas.filter((t) => dataDe(t).alojamiento === base.id);
  const porSlug = new Map(alojamientos.map((a) => [a.slug, a]));

  // 1 persona: renombrar y sacar el precio de pareja de la ficha.
  const dBase = dataDe(base);
  const base1 = { ...dBase, nombre: nombreDe(1), capacidad: 1 };
  delete base1.preciopareja;
  const cambiaBase =
    base.title !== nombreDe(1) || dBase.nombre !== nombreDe(1) || dBase.capacidad !== 1 || 'preciopareja' in dBase;
  if (cambiaBase) {
    pasos.push({ tipo: 'ficha-actualizar', id: base.id, titulo: nombreDe(1), data: base1, texto: `renombrar a «${nombreDe(1)}» (capacidad 1)` });
  }

  // 2, 3 y 4 personas: crear las que falten.
  const fichas = new Map(); // grupo → { id | null, existente }
  for (const n of GRUPOS) {
    const ya = porSlug.get(slugDe(n));
    if (ya) {
      fichas.set(n, { id: ya.id, existente: true });
      if (dataDe(ya).capacidad !== n) errores.push(`«${ya.title}» ya existe pero con capacidad ${dataDe(ya).capacidad}, no ${n}. Corregila en el CMS y volvé a correr.`);
      continue;
    }
    const data = { ...dBase, nombre: nombreDe(n), capacidad: n, precio: null, orden: dBase.orden ?? 1 };
    delete data.preciopareja;
    delete data.etiquetacapacidad;
    const publicada = n === 2 || publicarTodas;
    fichas.set(n, { id: null, existente: false });
    pasos.push({
      tipo: 'ficha-crear',
      grupo: n,
      titulo: nombreDe(n),
      slug: slugDe(n),
      status: publicada ? 'PUBLISHED' : 'DRAFT',
      data,
      texto: `crear «${nombreDe(n)}» (capacidad ${n}, ${publicada ? 'publicada' : 'borrador: sin precios todavía'})`,
    });
  }

  // Precios de pareja → ficha de 2 personas.
  const dosExistente = fichas.get(2)?.id ?? null;
  const tarifasDos = dosExistente ? tarifas.filter((t) => dataDe(t).alojamiento === dosExistente) : [];
  for (const t of tarifasBase) {
    const d = dataDe(t);
    if (d.preciopareja == null) continue;
    if (!esNumero(d.preciopareja)) {
      errores.push(`El precio por fecha «${d.desde} → ${d.hasta}» tiene un precio de pareja que no es un número: ${JSON.stringify(d.preciopareja)}.`);
      continue;
    }
    const yaMovida = tarifasDos.some((x) => dataDe(x).desde === d.desde && dataDe(x).hasta === d.hasta);
    if (!yaMovida) {
      pasos.push({
        tipo: 'tarifa-crear',
        desde: d.desde,
        hasta: d.hasta,
        precio: d.preciopareja,
        titulo: `${nombreDe(2)} · ${d.desde} a ${d.hasta}`,
        texto: `precio por fecha ${d.desde} → ${d.hasta} de «${nombreDe(2)}»: $ ${d.preciopareja} por noche (el de pareja)`,
      });
    }
    const limpia = { ...d };
    delete limpia.preciopareja;
    pasos.push({
      tipo: 'tarifa-actualizar',
      id: t.id,
      desde: d.desde,
      hasta: d.hasta,
      titulo: t.title,
      data: limpia,
      texto: `precio por fecha ${d.desde} → ${d.hasta} de «${nombreDe(1)}»: queda solo $ ${d.precio ?? '(vacío)'} (se le saca el precio de pareja)`,
    });
  }

  return { errores, pasos, base, tarifasBase };
}

// ── API ─────────────────────────────────────────────────────────────────────

const listaDe = (j) => (Array.isArray(j) ? j : j?.items ?? j?.data ?? []);

async function listar(base, token, slug, coleccion) {
  const ruta = `/tenants/${encodeURIComponent(slug)}/content-types/${coleccion}/entries`;
  const todas = [];
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    let lote;
    try {
      lote = listaDe(await api(base, token, `${ruta}?pageSize=${POR_PAGINA}&page=${page}`));
    } catch (err) {
      if (err instanceof ErrorApi && err.message.includes('→ 404')) {
        throw new ErrorApi(`La API no encontró la colección «${coleccion}» (404). Revisá que el espacio «${slug}» la tenga.`);
      }
      throw err;
    }
    todas.push(...lote);
    if (lote.length < POR_PAGINA) break;
  }
  return todas;
}

const idDe = (r) => r?.id ?? r?.entry?.id ?? r?.data?.id ?? null;

async function aplicarPasos(base, token, slug, plan, args) {
  const rutaA = `/tenants/${encodeURIComponent(slug)}/content-types/alojamientos/entries`;
  const rutaT = `/tenants/${encodeURIComponent(slug)}/content-types/tarifas/entries`;
  const idsNuevos = new Map(); // grupo → id
  const creadas = [];

  // 1) Fichas nuevas (primero: las tarifas necesitan su id).
  for (const p of plan.pasos.filter((x) => x.tipo === 'ficha-crear')) {
    const r = await api(base, token, rutaA, { metodo: 'POST', json: { title: p.titulo, slug: p.slug, status: p.status, data: p.data } });
    const id = idDe(r);
    if (!id) throw new ErrorApi(`El CMS creó «${p.titulo}» pero no devolvió su id. Revisá Alojamientos y volvé a correr: no duplica.`);
    idsNuevos.set(p.grupo, id);
    creadas.push({ coleccion: 'alojamientos', id, titulo: p.titulo });
    console.log(`  + ficha «${p.titulo}» (${p.status === 'PUBLISHED' ? 'publicada' : 'borrador'})`);
  }
  const idDos = idsNuevos.get(2) ?? plan.idDosExistente;

  // 2) Precios por fecha de la ficha de 2 personas.
  for (const p of plan.pasos.filter((x) => x.tipo === 'tarifa-crear')) {
    if (!idDos) throw new ErrorApi('No tengo el id de la ficha de 2 personas. No se movió ningún precio.');
    const data = { nombre: nombreDe(2), alojamiento: idDos, desde: p.desde, hasta: p.hasta, precio: p.precio };
    const r = await api(base, token, rutaT, { metodo: 'POST', json: { title: nombreDe(2), status: 'PUBLISHED', data } });
    creadas.push({ coleccion: 'tarifas', id: idDe(r), titulo: p.titulo });
    console.log(`  + precio ${p.desde} → ${p.hasta} para 2 personas: $ ${p.precio}`);
  }

  // 3) Recién ahora, sacarle el precio de pareja a los originales y renombrar la ficha de 1 persona.
  for (const p of plan.pasos.filter((x) => x.tipo === 'tarifa-actualizar')) {
    await api(base, token, `${rutaT}/${p.id}`, { metodo: 'PATCH', json: { data: p.data } });
    console.log(`  ~ precio ${p.desde} → ${p.hasta} de 1 persona: sin precio de pareja`);
  }
  for (const p of plan.pasos.filter((x) => x.tipo === 'ficha-actualizar')) {
    await api(base, token, `${rutaA}/${p.id}`, { metodo: 'PATCH', json: { title: p.titulo, data: p.data } });
    console.log(`  ~ ficha renombrada a «${p.titulo}»`);
  }
  return creadas;
}

function resumir(plan) {
  if (!plan.pasos.length) return console.log('  (sin cambios: ya está todo hecho)');
  for (const p of plan.pasos) console.log(`  ${p.tipo.endsWith('crear') ? '+' : '~'} ${p.texto}`);
}

async function principal() {
  const args = leerArgs(process.argv.slice(2));
  const slug = args.slug ?? 'calaguala';
  const base = (process.env.TRICODE_API_BASE ?? 'https://cms.tricode.studio/api/v1').replace(/\/+$/, '');
  const token = process.env.TRICODE_TOKEN;

  let estado;
  if (args['desde-archivo']) {
    if (args.aplicar) throw new ErrorApi('--desde-archivo solo sirve para dry-run.');
    estado = JSON.parse(readFileSync(args['desde-archivo'], 'utf8'));
    estado = { alojamientos: estado.alojamientos ?? [], tarifas: estado.tarifas ?? [] };
  } else {
    if (!token) throw new ErrorApi('Falta la variable de entorno TRICODE_TOKEN.');
    estado = {
      alojamientos: await listar(base, token, slug, 'alojamientos'),
      tarifas: await listar(base, token, slug, 'tarifas'),
    };
  }

  const plan = planificar(estado, { publicarTodas: Boolean(args['publicar-todas']) });
  console.log(`Espacio: ${slug}   API: ${base}`);
  console.log(args.aplicar ? 'Modo: APLICAR' : 'Modo: dry-run (no se escribe nada; usá --aplicar para aplicar)');
  if (plan.errores.length) {
    console.error('\nNo se puede continuar. No se escribió nada:');
    for (const e of plan.errores) console.error(`  ✗ ${e}`);
    process.exitCode = 1;
    return;
  }
  console.log('\nCambios:');
  resumir(plan);
  if (!args.aplicar) {
    if (plan.pasos.some((p) => p.tipo === 'ficha-crear' && p.status === 'DRAFT')) {
      console.log('\nNota: las fichas de 3 y 4 personas quedan en borrador. Se publican desde el CMS cuando tengan sus precios.');
    }
    return;
  }
  if (!plan.pasos.length) return;
  if (!(await confirmar('\nSe va a modificar contenido del CMS de producción.', args.si))) {
    return console.log('Cancelado. No se escribió nada.');
  }

  // Respaldo de lo que se va a modificar.
  const dir = process.env.TRICODE_BACKUP_DIR ?? DIR_RESPALDO_DEFECTO;
  mkdirSync(dir, { recursive: true });
  const archivo = join(dir, `carpa-por-capacidad-${slug}-${sello()}.json`);
  const ids = new Set(plan.pasos.filter((p) => p.tipo.endsWith('actualizar')).map((p) => p.id));
  writeFileSync(
    archivo,
    JSON.stringify(
      {
        nota: 'Estado anterior de lo que modificó carpa-por-capacidad.mjs. Para volver atrás: restaurar estos datos a mano en el CMS y borrar las fichas y precios nuevos.',
        alojamientos: estado.alojamientos.filter((a) => ids.has(a.id)),
        tarifas: estado.tarifas.filter((t) => ids.has(t.id)),
      },
      null,
      2,
    ),
    'utf8',
  );
  console.log(`\nRespaldo guardado en: ${archivo}`);

  // Releer: si alguien tocó algo mientras tanto, no escribir.
  const ahora = {
    alojamientos: await listar(base, token, slug, 'alojamientos'),
    tarifas: await listar(base, token, slug, 'tarifas'),
  };
  const firma = (x) => JSON.stringify([x.alojamientos, x.tarifas].map((l) => l.map((e) => [e.id, e.updatedAt ?? null])));
  if (firma(ahora) !== firma(estado)) {
    throw new ErrorApi('El contenido cambió en el CMS desde que lo leí. No se escribió nada. Volvé a correr el script.');
  }

  plan.idDosExistente = estado.alojamientos.find((a) => a.slug === slugDe(2))?.id ?? null;
  console.log('\nEscribiendo:');
  try {
    await aplicarPasos(base, token, slug, plan, args);
  } catch (err) {
    console.error(`\nFalló a mitad de camino: ${err.message}`);
    console.error('Lo ya creado se queda. Podés volver a correr el script: completa solo lo que falte, sin duplicar.');
    console.error(`Respaldo: ${archivo}`);
    process.exitCode = 1;
    return;
  }

  // Verificar.
  const final = {
    alojamientos: await listar(base, token, slug, 'alojamientos'),
    tarifas: await listar(base, token, slug, 'tarifas'),
  };
  const resto = planificar(final, { publicarTodas: Boolean(args['publicar-todas']) });
  if (resto.errores.length || resto.pasos.length) {
    console.error('\nOJO: el CMS no refleja todo lo esperado. Falta:');
    for (const e of resto.errores) console.error(`  ✗ ${e}`);
    for (const p of resto.pasos) console.error(`  ✗ ${p.texto}`);
    console.error(`Respaldo: ${archivo}`);
    process.exitCode = 1;
    return;
  }
  console.log('\nListo y verificado. El sitio muestra los cambios en unos 5 minutos.');
  console.log('Falta cargar en «Precios por fecha» los precios de 3 y 4 personas (y publicar esas fichas).');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((err) => {
    console.error(err instanceof ErrorApi ? err.message : `Error: ${err.message}`);
    process.exitCode = 1;
  });
}
