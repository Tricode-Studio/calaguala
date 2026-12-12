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
 *      OJO con los cupos: el sitio los cuenta POR FICHA (lib/cms.ts `cuposLibres`),
 *      así que las 4 fichas ofrecen cada una los mismos N cupos de la MISMA parcela
 *      física y se podría vender de más. Se copian igual (decisión tomada); el
 *      script lo avisa en el dry-run y al cerrar --aplicar. Si hace falta, bajar
 *      los cupos de las fichas de 2, 3 y 4 en el CMS.
 *      La ficha de 2 personas toma el precio base de la «preciopareja» de la ficha
 *      actual (si existe); las de 3 y 4 quedan sin precio.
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
 * Token sin dejarlo en el historial de PowerShell (no lo escribas en la línea de comandos):
 *
 *   $t = Read-Host 'Token' -AsSecureString
 *   $env:TRICODE_TOKEN = [System.Net.NetworkCredential]::new('', $t).Password
 *   node scripts/carpa-por-capacidad.mjs              (dry-run)
 *   node scripts/carpa-por-capacidad.mjs --aplicar    (aplica)
 *   Remove-Item Env:TRICODE_TOKEN                     (al terminar)
 *
 *   node scripts/carpa-por-capacidad.mjs --desde-archivo estado.json   (dry-run offline)
 *
 * `estado.json` tiene la forma { "alojamientos": [...], "tarifas": [...] } (y,
 * opcional, "unidades": [...]) con las entradas tal como las devuelve la API.
 * Las variantes («unidades») de la ficha base NO se copian: solo se avisa.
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

// El CMS rechaza con 400 las claves que no están en el esquema de la colección.
const CAMPOS_ALOJAMIENTO = [
  'nombre', 'tipo', 'descripcion', 'capacidad', 'cupos', 'etiquetacapacidad', 'precio',
  'preciopareja', 'preciounidad', 'caracteristicas', 'incluye', 'fotos', 'orden',
];
const CAMPOS_TARIFA = ['nombre', 'alojamiento', 'desde', 'hasta', 'precio', 'preciopareja'];

const nombreDe = (n) => `${NOMBRE_BASE} · ${n} ${n === 1 ? 'persona' : 'personas'}`;
const slugDe = (n) => `${BASE_SLUG}-${n}-${n === 1 ? 'persona' : 'personas'}`;
const esNumero = (v) => typeof v === 'number' && Number.isFinite(v);
const dataDe = (e) => e?.data ?? {};
const soloCampos = (data, lista) => Object.fromEntries(Object.entries(data).filter(([k]) => lista.includes(k)));
const sobrantes = (data, lista) => Object.keys(data).filter((k) => !lista.includes(k));

/** Advertencia de cupos (la base se copia a las fichas nuevas). null si no aplica. */
function advertenciaCupos(plan) {
  const cupos = dataDe(plan.base).cupos;
  if (!plan.pasos.some((p) => p.tipo === 'ficha-crear') || !esNumero(cupos)) return null;
  return [
    `ATENCIÓN con los cupos: la ficha base tiene ${cupos} cupos y se copian a las fichas nuevas.`,
    `  El sitio cuenta los cupos por ficha (lib/cms.ts «cuposLibres»), así que las 4 fichas de parcela ofrecen`,
    `  cada una ${cupos} cupos de la misma parcela física y se podría vender de más. Tu hermana confirma`,
    `  cada solicitud a mano, pero hay que tenerlo presente. Si hace falta, bajá los cupos de las fichas`,
    `  de 2, 3 y 4 personas en el CMS.`,
  ].join('\n');
}

/**
 * Calcula qué hay que hacer a partir del estado actual. Función pura (sin red).
 * Devuelve { errores, pasos } donde cada paso describe una escritura.
 */
export function planificar({ alojamientos, tarifas, unidades = [] }, { publicarTodas = false } = {}) {
  const errores = [];
  const pasos = [];
  const avisos = [];

  const base =
    alojamientos.find((a) => a.slug === BASE_SLUG) ??
    alojamientos.find((a) => dataDe(a).tipo === 'carpa' && dataDe(a).capacidad === 1);
  if (!base) {
    return { errores: [`No encuentro la ficha «${NOMBRE_BASE}» en Alojamientos (slug «${BASE_SLUG}»).`], pasos, avisos };
  }

  const variantes = unidades.filter((u) => dataDe(u).alojamiento === base.id).length;
  if (variantes > 0) {
    avisos.push(`La ficha base tiene ${variantes} variantes que NO se copian a las fichas nuevas.`);
  }
  const avisarSobrantes = (titulo, data, lista) => {
    const extra = sobrantes(data, lista);
    if (extra.length) avisos.push(`«${titulo}»: el CMS no acepta las claves ${extra.map((k) => `«${k}»`).join(', ')}; no se envían.`);
  };

  const tarifasBase = tarifas.filter((t) => dataDe(t).alojamiento === base.id);
  const porSlug = new Map(alojamientos.map((a) => [a.slug, a]));

  // 1 persona: renombrar y sacar el precio de pareja de la ficha.
  const dBase = dataDe(base);
  const base1 = { ...dBase, nombre: nombreDe(1), capacidad: 1 };
  delete base1.preciopareja;
  const cambiaBase =
    base.title !== nombreDe(1) || dBase.nombre !== nombreDe(1) || dBase.capacidad !== 1 || 'preciopareja' in dBase;
  if (cambiaBase) {
    avisarSobrantes(nombreDe(1), base1, CAMPOS_ALOJAMIENTO);
    pasos.push({ tipo: 'ficha-actualizar', id: base.id, titulo: nombreDe(1), data: soloCampos(base1, CAMPOS_ALOJAMIENTO), texto: `renombrar a «${nombreDe(1)}» (capacidad 1)` });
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
    let precio = null;
    let fuente = 'sin precio base';
    if (n === 2 && dBase.preciopareja != null) {
      if (esNumero(dBase.preciopareja)) {
        precio = dBase.preciopareja;
        fuente = `precio base $ ${precio} tomado del precio de pareja de la ficha base`;
      } else {
        errores.push(`La ficha base tiene un precio de pareja que no es un número: ${JSON.stringify(dBase.preciopareja)}.`);
      }
    }
    const data = { ...dBase, nombre: nombreDe(n), capacidad: n, precio, orden: dBase.orden ?? 1 };
    delete data.preciopareja;
    delete data.etiquetacapacidad;
    avisarSobrantes(nombreDe(n), data, CAMPOS_ALOJAMIENTO);
    const publicada = n === 2 || publicarTodas;
    fichas.set(n, { id: null, existente: false });
    pasos.push({
      tipo: 'ficha-crear',
      grupo: n,
      titulo: nombreDe(n),
      slug: slugDe(n),
      status: publicada ? 'PUBLISHED' : 'DRAFT',
      data: soloCampos(data, CAMPOS_ALOJAMIENTO),
      texto: `crear «${nombreDe(n)}» (capacidad ${n}, ${publicada ? 'publicada' : 'borrador: sin precios todavía'}; ${n === 2 ? fuente : 'sin precio base'})`,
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
        nombre: d.nombre ?? t.title,
        titulo: `${nombreDe(2)} · ${d.desde} a ${d.hasta}`,
        texto: `precio por fecha ${d.desde} → ${d.hasta} de «${nombreDe(2)}»: $ ${d.preciopareja} por noche (el de pareja)`,
      });
    }
    const limpia = { ...d };
    delete limpia.preciopareja;
    avisarSobrantes(t.title ?? `${d.desde} a ${d.hasta}`, limpia, CAMPOS_TARIFA);
    pasos.push({
      tipo: 'tarifa-actualizar',
      id: t.id,
      desde: d.desde,
      hasta: d.hasta,
      titulo: t.title,
      data: soloCampos(limpia, CAMPOS_TARIFA),
      texto: `precio por fecha ${d.desde} → ${d.hasta} de «${nombreDe(1)}»: queda solo $ ${d.precio ?? '(vacío)'} (se le saca el precio de pareja)`,
    });
  }

  return { errores, pasos, avisos, base, tarifasBase };
}

// ── API ─────────────────────────────────────────────────────────────────────

const listaDe = (j) => (Array.isArray(j) ? j : j?.items ?? j?.data ?? []);

async function listar(base, token, slug, coleccion, { opcional = false } = {}) {
  const ruta = `/tenants/${encodeURIComponent(slug)}/content-types/${coleccion}/entries`;
  const todas = [];
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    let lote;
    try {
      lote = listaDe(await api(base, token, `${ruta}?pageSize=${POR_PAGINA}&page=${page}`));
    } catch (err) {
      if (err instanceof ErrorApi && err.message.includes('→ 404')) {
        if (opcional) return [];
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
  // Orden de escrituras: primero se CREA todo lo nuevo (fichas y tarifas de 2 personas) y
  // recién después se LE SACA el precio de pareja a lo original (ficha base, y al final las
  // tarifas base). Así, si se corta en el medio, nunca queda un precio de pareja perdido:
  // el original sigue ahí hasta que su copia ya existe, y volver a correr completa lo que falte.
  for (const p of plan.pasos.filter((x) => x.tipo === 'tarifa-crear')) {
    if (!idDos) throw new ErrorApi('No tengo el id de la ficha de 2 personas. No se movió ningún precio.');
    const nombre = String(p.nombre ?? '').trim() || nombreDe(2);
    const data = soloCampos({ nombre, alojamiento: idDos, desde: p.desde, hasta: p.hasta, precio: p.precio }, CAMPOS_TARIFA);
    const r = await api(base, token, rutaT, { metodo: 'POST', json: { title: nombre, status: 'PUBLISHED', data } });
    creadas.push({ coleccion: 'tarifas', id: idDe(r), titulo: p.titulo });
    console.log(`  + precio ${p.desde} → ${p.hasta} para 2 personas: $ ${p.precio}`);
  }

  // 3) Renombrar la ficha base y sacarle el precio de pareja (ya está copiado a la de 2).
  for (const p of plan.pasos.filter((x) => x.tipo === 'ficha-actualizar')) {
    await api(base, token, `${rutaA}/${p.id}`, { metodo: 'PATCH', json: { title: p.titulo, data: p.data } });
    console.log(`  ~ ficha renombrada a «${p.titulo}»`);
  }

  // 4) Por último, sacarle el precio de pareja a las tarifas base.
  for (const p of plan.pasos.filter((x) => x.tipo === 'tarifa-actualizar')) {
    await api(base, token, `${rutaT}/${p.id}`, { metodo: 'PATCH', json: { data: p.data } });
    console.log(`  ~ precio ${p.desde} → ${p.hasta} de 1 persona: sin precio de pareja`);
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
    estado = { alojamientos: estado.alojamientos ?? [], tarifas: estado.tarifas ?? [], unidades: estado.unidades ?? [] };
  } else {
    if (!token) throw new ErrorApi('Falta la variable de entorno TRICODE_TOKEN.');
    estado = {
      alojamientos: await listar(base, token, slug, 'alojamientos'),
      tarifas: await listar(base, token, slug, 'tarifas'),
      unidades: await listar(base, token, slug, 'unidades', { opcional: true }),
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
  if (plan.avisos?.length) {
    console.log('\nAvisos:');
    for (const a of plan.avisos) console.log(`  ! ${a}`);
  }
  const cupos = advertenciaCupos(plan);
  if (cupos) console.log(`\n${cupos}`);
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
  if (cupos) console.log(`\n${cupos}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((err) => {
    console.error(err instanceof ErrorApi ? err.message : `Error: ${err.message}`);
    process.exitCode = 1;
  });
}
