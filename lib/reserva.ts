import { cotizar } from './tarifas';
import type { Alojamiento, LineaSolicitud } from './types';

/**
 * Qué alojamientos se ofrecen para un grupo. De la parcela hay una ficha por
 * cantidad de personas: se muestra solo la más chica que alcance. Si ninguna
 * alcanza, se muestran todas (con el aviso de que no alcanzan). Glamping y
 * demás tipos no se filtran.
 */
export function alojamientosParaPersonas(alojamientos: Alojamiento[], personas: number): Alojamiento[] {
  const carpas = alojamientos.filter((a) => a.tipo === 'carpa');
  const capacidad = Math.min(...carpas.filter((a) => a.capacidad >= personas).map((a) => a.capacidad));
  return alojamientos.filter(
    (a) => a.tipo !== 'carpa' || personas < 1 || !Number.isFinite(capacidad) || a.capacidad === capacidad,
  );
}

/** Suma lo estimado de todos los alojamientos pedidos. `null` si alguno es «a consultar». */
export function totalEstimado(
  lineas: LineaSolicitud[],
  alojamientos: Alojamiento[],
  llegada: string,
  salida: string,
): number | null {
  let total = 0;
  for (const l of lineas) {
    const a = alojamientos.find((x) => x.id === l.tipoAlojamientoId);
    const c = a ? cotizar(a, llegada, salida, l.cantidadPersonas) : null;
    if (!c || c.total === null) return null;
    total += c.total;
  }
  return total;
}
