import { MARCA_IDIOMA, type Idioma } from '@/lib/i18n/idioma';
import { textos } from '@/lib/i18n/textos';
import { formatoLargo } from '@/lib/fechas';
import type { Alojamiento } from '@/lib/types';
import type { Datos, Seleccion } from './FlujoReservaContext';

/** Texto para WhatsApp: seguimiento o respaldo si el envío falla. */
export function mensajeSolicitud(sel: Seleccion, datos: Datos, alojamientos: Alojamiento[], idioma: Idioma, codigo?: string): string {
  const T = textos(idioma).reserva.mensaje;
  const items = sel.lineas.map((l) => ({
    nombre: alojamientos.find((a) => a.id === l.tipoAlojamientoId)?.nombre ?? T.aDefinir,
    personas: Number(l.cantidadPersonas) || 0,
  }));
  const varios = items.length > 1;
  const totalPersonas = items.reduce((suma, i) => suma + i.personas, 0);
  return [
    T.saludo,
    ...items.map((i) => (varios ? `• ${i.nombre} (${T.personas}: ${i.personas || '-'})` : `• ${i.nombre}`)),
    `• ${T.llegada}: ${sel.fechaLlegada ? formatoLargo(sel.fechaLlegada, idioma) : '-'}`,
    `• ${T.salida}: ${sel.fechaSalida ? formatoLargo(sel.fechaSalida, idioma) : '-'}`,
    `• ${T.personas}: ${totalPersonas || '-'}`,
    datos.nombre ? `• ${T.nombre}: ${datos.nombre}` : null,
    datos.comentarios ? `• ${T.comentarios}: ${datos.comentarios}` : null,
    codigo ? `• ${codigo}` : null,
    MARCA_IDIOMA[idioma],
  ]
    .filter(Boolean)
    .join('\n');
}
