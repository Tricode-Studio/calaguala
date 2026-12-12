'use client';

import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { formatoLargo, noches } from '@/lib/fechas';
import { formatoPesos } from '@/lib/precio';
import { totalEstimado } from '@/lib/reserva';
import { linkWhatsApp } from '@/lib/whatsapp';
import { useFlujoReserva } from './FlujoReservaContext';
import { mensajeSolicitud } from './mensaje';
import { PrecioFechas } from './PrecioFechas';

export function PasoOpciones() {
  const idioma = useIdioma();
  const T = useTextos().reserva;
  const { estado, dispatch, config } = useFlujoReserva();
  const { seleccion: s, disponibilidad } = estado;
  if (!disponibilidad) return null;

  const n = noches(s.fechaLlegada, s.fechaSalida);
  const filas = disponibilidad.lineas.map((l, i) => ({
    ...l,
    indice: i,
    alojamiento: config.alojamientos.find((a) => a.id === l.tipoAlojamientoId),
  }));
  const varios = filas.length > 1;
  const personasTotal = filas.reduce((suma, f) => suma + f.cantidadPersonas, 0);
  const todasOk = filas.length > 0 && filas.every((f) => f.alojamiento && f.estado !== 'no-disponible');
  const ninguna = filas.every((f) => f.estado === 'no-disponible');
  const total = varios ? totalEstimado(filas, config.alojamientos, s.fechaLlegada, s.fechaSalida) : null;
  const wa = linkWhatsApp(config.whatsapp, mensajeSolicitud(s, estado.datos, config.alojamientos, idioma));

  return (
    <div className="space-y-6">
      <p className="text-lead">
        {T.resumen(formatoLargo(s.fechaLlegada, idioma), formatoLargo(s.fechaSalida, idioma), n, String(personasTotal))}
      </p>

      {disponibilidad.origen === 'local' ? (
        <p className="text-tinta-suave">
          {T.sinConexion}
        </p>
      ) : null}

      <section aria-labelledby="titulo-seleccion">
        <h3 id="titulo-seleccion" className="mb-3 font-semibold text-eucalipto">{T.tuSeleccion}</h3>
        <ul className="space-y-3">
          {filas.map(({ alojamiento: a, estado: est, indice, cantidadPersonas }) => {
            const bloqueada = est === 'no-disponible';
            return (
              <li key={indice}
                className={`flex items-start gap-4 rounded-[var(--radius-control)] border-[1.5px] px-4 py-4 ${
                  bloqueada ? 'border-arena bg-arena/40 text-tinta-suave' : 'border-eucalipto bg-arena'
                }`}>
                <span className="flex-1">
                  {varios ? <span className="block text-paso text-tinta-suave">{T.alojamientoN(indice + 1)}</span> : null}
                  <span className="block font-semibold">{a?.nombre}</span>
                  <span className="block text-paso">{T.personasN(cantidadPersonas)}</span>
                  <span className="block text-paso">{T.estados[est]}</span>
                  {a && cantidadPersonas > a.capacidad ? (
                    <span className="block text-paso">{T.capacidadMaxima(a.capacidad)}</span>
                  ) : null}
                </span>
                {a ? (
                  <PrecioFechas alojamiento={a} llegada={s.fechaLlegada} salida={s.fechaSalida} personas={cantidadPersonas} className="max-w-[14rem] text-right" />
                ) : null}
              </li>
            );
          })}
        </ul>
        {total !== null ? <p className="mt-3 font-semibold text-eucalipto">{T.totalGeneral(formatoPesos(total, idioma))}</p> : null}
      </section>

      {ninguna ? (
        <p role="status" className="rounded-[var(--radius-control)] bg-arena px-4 py-3">
          {T.sinOpciones}
          {wa ? (
            <>
              {T.sinOpcionesWa.antes}
              <a href={wa} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                {T.sinOpcionesWa.enlace}
              </a>
              {T.sinOpcionesWa.despues}
            </>
          ) : null}
          {'.'}
        </p>
      ) : !todasOk ? (
        <p role="status" className="rounded-[var(--radius-control)] bg-arena px-4 py-3">{T.algunaNoDisponible}</p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" onClick={() => dispatch({ tipo: 'ir', paso: 1 })} className="boton boton-secundario text-eucalipto">
          {T.cambiarFechas}
        </button>
        <button type="button" disabled={!todasOk} onClick={() => dispatch({ tipo: 'ir', paso: 3 })} className="boton boton-primario">
          {T.continuar}
        </button>
      </div>
    </div>
  );
}
