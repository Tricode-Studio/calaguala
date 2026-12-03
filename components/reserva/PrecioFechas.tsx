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
  const c = cotizar(a, llegada, salida, personas);
  if (!c) return <span className={`block text-paso text-tinta-suave ${className}`}>Tarifa a consultar</span>;
  const porNoche =
    c.minimo === c.maximo ? formatoPesos(c.minimo) : `${formatoPesos(c.minimo)} a ${formatoPesos(c.maximo)}`;
  return (
    <span className={`block text-paso ${className}`}>
      <span className="block font-semibold text-eucalipto">
        {porNoche} {a.precioUnidad}
      </span>
      {c.total !== null && c.noches > 1 ? (
        <span className="block text-tinta-suave">
          Total estimado: {formatoPesos(c.total)} ({c.noches} noches)
        </span>
      ) : null}
    </span>
  );
}
