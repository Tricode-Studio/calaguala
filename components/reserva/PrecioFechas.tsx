import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { formatoPesos } from '@/lib/precio';
import { cotizar } from '@/lib/tarifas';
import type { Alojamiento } from '@/lib/types';

/** Precio de un alojamiento para las fechas y personas elegidas. */
export function PrecioFechas({
  alojamiento: a,
  llegada,
  salida,
  personas,
  className = '',
}: {
  alojamiento: Alojamiento;
  llegada: string;
  salida: string;
  personas: number;
  className?: string;
}) {
  const idioma = useIdioma();
  const T = useTextos().reserva;
  const c = cotizar(a, llegada, salida, personas);
  if (!c) return <span className={`block text-paso text-tinta-suave ${className}`}>{T.aConsultar}</span>;
  const porNoche =
    c.minimo === c.maximo ? formatoPesos(c.minimo, idioma) : T.rango(formatoPesos(c.minimo, idioma), formatoPesos(c.maximo, idioma));
  return (
    <span className={`block text-paso ${className}`}>
      <span className="block font-semibold text-eucalipto">
        {porNoche} {a.precioUnidad}
      </span>
      {c.total !== null && c.noches > 1 ? (
        <span className="block text-tinta-suave">
          {T.totalEstimado(formatoPesos(c.total, idioma), c.noches)}
        </span>
      ) : null}
    </span>
  );
}
