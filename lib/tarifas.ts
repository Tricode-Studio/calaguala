/**
 * Precios por fecha (colección `tarifas` del CMS). Funciones puras: las usan
 * el servidor y el flujo de reserva en el navegador.
 */
import { noches, sumarDias } from './fechas';
import type { Alojamiento, Tarifa } from './types';

/** Más allá de esto no se cotiza: casi seguro es una fecha mal escrita. */
export const MAX_NOCHES_COTIZACION = 90;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const valido = (n: number | null | undefined): n is number => typeof n === 'number' && n > 0;

/**
 * Tarifa que rige una noche. Si dos rangos se pisan gana el más corto (el más
 * específico: «Carnaval» dentro de «Febrero»).
 */
export function tarifaDeNoche(tarifas: Tarifa[], fecha: string): Tarifa | undefined {
  return tarifas
    .filter((t) => t.desde <= fecha && fecha <= t.hasta)
    .sort(
      (x, y) =>
        noches(x.desde, x.hasta) - noches(y.desde, y.hasta) ||
        y.desde.localeCompare(x.desde) ||
        x.id.localeCompare(y.id),
    )[0];
}

/**
 * Precio de una noche para esa cantidad de personas, o `null` si no se puede
 * saber. Una tarifa reemplaza los DOS precios del alojamiento: si le falta el
 * que corresponde, no se completa con el precio común (sería el de otra fecha).
 */
function precioDeNoche(a: Alojamiento, tarifa: Tarifa | undefined, personas: number): number | null {
  const fuente = tarifa ?? a;
  const distinguePareja = valido(a.precioPareja) || valido(tarifa?.precioPareja);
  if (!distinguePareja) return valido(fuente.precio) ? fuente.precio : null;
  if (personas === 1) return valido(fuente.precio) ? fuente.precio : null;
  if (personas === 2) return valido(fuente.precioPareja) ? fuente.precioPareja : null;
  return null;
}

export interface Cotizacion {
  noches: number;
  /** Precio por noche más bajo y más alto dentro de la estadía. */
  minimo: number;
  maximo: number;
  /** `null` cuando no se puede sumar sin adivinar. */
  total: number | null;
  /** Nombres de las tarifas que se aplicaron. */
  temporadas: string[];
}

/** Cotiza la estadía (`salida` no se cobra). `null` = "a consultar" o fechas incompletas. */
export function cotizar(a: Alojamiento, llegada: string, salida: string, personas: number): Cotizacion | null {
  if (!FECHA.test(llegada) || !FECHA.test(salida)) return null;
  const n = noches(llegada, salida);
  if (!(n >= 1 && n <= MAX_NOCHES_COTIZACION)) return null;
  if (!(personas >= 1) || personas > a.capacidad) return null;

  const precios: number[] = [];
  const temporadas = new Set<string>();
  for (let i = 0; i < n; i++) {
    const tarifa = tarifaDeNoche(a.tarifas ?? [], sumarDias(llegada, i));
    const precio = precioDeNoche(a, tarifa, personas);
    if (precio === null) return null;
    precios.push(precio);
    if (tarifa) temporadas.add(tarifa.nombre);
  }
  // «por persona» / «per person» / «por pessoa» en la unidad: el total depende de cómo se cobre a un grupo.
  const sumable = !/persona|person|pessoa/i.test(a.precioUnidad) || personas === 1;
  return {
    noches: n,
    minimo: Math.min(...precios),
    maximo: Math.max(...precios),
    total: sumable ? precios.reduce((s, p) => s + p, 0) : null,
    temporadas: [...temporadas],
  };
}
