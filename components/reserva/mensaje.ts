import { MARCA_IDIOMA, type Idioma } from '@/lib/i18n/idioma';
import { textos } from '@/lib/i18n/textos';
import { formatoLargo } from '@/lib/fechas';
import type { Alojamiento } from '@/lib/types';
import type { Datos, Seleccion } from './FlujoReservaContext';

/** Texto para WhatsApp: seguimiento o respaldo si el envío falla. */
export function mensajeSolicitud(sel: Seleccion, datos: Datos, aloj: Alojamiento | undefined, idioma: Idioma): string {
  const T = textos(idioma).reserva.mensaje;
  return [
    T.saludo,
    `• ${aloj?.nombre ?? T.aDefinir}`,
    `• ${T.llegada}: ${sel.fechaLlegada ? formatoLargo(sel.fechaLlegada, idioma) : '-'}`,
    `• ${T.salida}: ${sel.fechaSalida ? formatoLargo(sel.fechaSalida, idioma) : '-'}`,
    `• ${T.personas}: ${datos.cantidadPersonas || sel.cantidadPersonas}`,
    datos.nombre ? `• ${T.nombre}: ${datos.nombre}` : null,
    datos.comentarios ? `• ${T.comentarios}: ${datos.comentarios}` : null,
    MARCA_IDIOMA[idioma],
  ]
    .filter(Boolean)
    .join('\n');
}
