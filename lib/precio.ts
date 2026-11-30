import type { Alojamiento } from './types';

const formato = (n: number) =>
  new Intl.NumberFormat('es-UY', { style: 'currency', currency: 'UYU', maximumFractionDigits: 0 }).format(n);

export function textoPrecio(a: Pick<Alojamiento, 'precio' | 'precioUnidad'>): string {
  if (a.precio === null || a.precio <= 0) return 'Tarifa a consultar';
  return `${formato(a.precio)} ${a.precioUnidad}`.trim();
}

/** Precio para 2 personas (pareja), o null si el alojamiento no lo tiene cargado. */
export function textoPrecioPareja(a: Pick<Alojamiento, 'precioPareja' | 'precioUnidad'>): string | null {
  if (a.precioPareja == null || a.precioPareja <= 0) return null;
  return `${formato(a.precioPareja)} ${a.precioUnidad}`.trim();
}

/** Precio que corresponde a la cantidad de personas elegida en la reserva. */
export function textoPrecioSegun(
  a: Pick<Alojamiento, 'precio' | 'precioPareja' | 'precioUnidad'>,
  personas: number,
): string {
  const pareja = personas === 2 ? textoPrecioPareja(a) : null;
  return pareja ? `${pareja} (2 personas)` : textoPrecio(a);
}
