import { useTextos } from '@/lib/i18n/contexto';
import type { Paso } from './FlujoReservaContext';

export function Stepper({ paso }: { paso: Paso }) {
  const T = useTextos().reserva;
  return (
    <nav aria-label={T.progreso}>
      <ol className="grid grid-cols-4 gap-2">
        {T.pasos.map((n, i) => {
          const num = (i + 1) as Paso;
          const estado = num < paso ? 'hecho' : num === paso ? 'actual' : 'pendiente';
          return (
            <li key={n} aria-current={estado === 'actual' ? 'step' : undefined} className="min-w-0">
              <span className={`block h-1.5 rounded-full ${estado === 'pendiente' ? 'bg-arena' : 'bg-eucalipto'}`} />
              <span className={`mt-2 block truncate text-paso ${estado === 'actual' ? 'font-semibold text-eucalipto' : 'text-tinta-suave'}`}>
                <span className="sr-only">{T.pasoDe(num)}</span>
                <span aria-hidden="true">{num}. </span>
                <span className="hidden sm:inline">{n}</span>
                {estado === 'hecho' ? <span className="sr-only">{T.completado}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
