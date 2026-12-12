'use client';

import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { ruta } from '@/lib/i18n/idioma';
import Link from 'next/link';
import { formatoLargo } from '@/lib/fechas';
import { linkWhatsApp } from '@/lib/whatsapp';
import { useFlujoReserva } from './FlujoReservaContext';
import { mensajeSolicitud } from './mensaje';

export function PasoConfirmacion() {
  const idioma = useIdioma();
  const T = useTextos().reserva;
  const { estado, config } = useFlujoReserva();
  const { seleccion: s, datos: d } = estado;
  const items = s.lineas.map((l) => {
    const a = config.alojamientos.find((x) => x.id === l.tipoAlojamientoId);
    const personas = Number(l.cantidadPersonas) || 0;
    // Si la cantidad coincide con la del alojamiento («· 2 personas») no se repite.
    return { nombre: a?.nombre ?? '', personas, repetir: !a || a.capacidad !== personas };
  });
  const personasTotal = items.reduce((suma, i) => suma + i.personas, 0);
  const wa = linkWhatsApp(config.whatsapp, mensajeSolicitud(s, d, config.alojamientos, idioma));

  return (
    <div className="space-y-7">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-eucalipto text-cal">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12.5l4.2 4L19 7" /></svg>
        </span>
        <p className="text-lead">
          {T.gracias(d.nombre.split(' ')[0] ?? '')} <strong className="font-semibold">{T.noConfirmada}</strong>{' '}
          {T.teEscribe(d.whatsapp, d.email)} {config.tiempoRespuesta}
        </p>
      </div>

      <dl className="grid gap-x-8 gap-y-3 rounded-[var(--radius-control)] bg-arena px-5 py-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-paso text-tinta-suave">{T.alojamiento}</dt>
          <dd className="font-semibold">
            {items.length > 1 ? (
              <ul className="space-y-0.5">
                {items.map((i, k) => <li key={k}>{i.nombre}{i.repetir ? ` · ${T.personasN(i.personas)}` : ''}</li>)}
              </ul>
            ) : items[0]?.nombre}
          </dd>
        </div>
        <div><dt className="text-paso text-tinta-suave">{T.llegada}</dt><dd className="font-semibold">{formatoLargo(s.fechaLlegada, idioma)}</dd></div>
        <div><dt className="text-paso text-tinta-suave">{T.salida}</dt><dd className="font-semibold">{formatoLargo(s.fechaSalida, idioma)}</dd></div>
        <div><dt className="text-paso text-tinta-suave">{T.huespedesResumen}</dt><dd className="font-semibold">{personasTotal}</dd></div>
      </dl>

      <div className="flex flex-col gap-3 sm:flex-row">
        {wa ? (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="boton boton-primario">
            {T.seguirWhatsapp}
          </a>
        ) : null}
        <Link href={ruta('/', idioma)} className="boton boton-secundario text-eucalipto">{T.volverInicio}</Link>
      </div>
    </div>
  );
}
