'use client';

import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { formatoLargo, noches } from '@/lib/fechas';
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
  const opciones = disponibilidad.opciones
    .map((o) => ({ ...o, alojamiento: config.alojamientos.find((a) => a.id === o.tipoAlojamientoId) }))
    .filter((o) => o.alojamiento);
  const elegida = opciones.find((o) => o.tipoAlojamientoId === s.tipoAlojamientoId);
  const puedeSeguir = elegida && elegida.estado !== 'no-disponible';
  const ninguna = opciones.every((o) => o.estado === 'no-disponible');
  const wa = linkWhatsApp(config.whatsapp, mensajeSolicitud(s, estado.datos, elegida?.alojamiento, idioma));

  return (
    <div className="space-y-6">
      <p className="text-lead">
        {T.resumen(formatoLargo(s.fechaLlegada, idioma), formatoLargo(s.fechaSalida, idioma), n, s.cantidadPersonas)}
      </p>

      {disponibilidad.origen === 'local' ? (
        <p className="text-tinta-suave">
          {T.sinConexion}
        </p>
      ) : null}

      <fieldset>
        <legend className="mb-3 font-semibold text-eucalipto">{T.elegiOpcion}</legend>
        <div className="space-y-3">
          {opciones.map(({ alojamiento: a, estado: est, tipoAlojamientoId }) => {
            const bloqueada = est === 'no-disponible';
            return (
              <label key={tipoAlojamientoId}
                className={`flex min-h-14 items-start gap-4 rounded-[var(--radius-control)] border-[1.5px] px-4 py-4 ${
                  bloqueada ? 'cursor-not-allowed border-arena bg-arena/40 text-tinta-suave'
                    : 'cursor-pointer border-arena-oscura bg-nieve has-[:checked]:border-eucalipto has-[:checked]:bg-arena has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-mar'
                }`}>
                <input type="radio" name="opcion" value={tipoAlojamientoId} disabled={bloqueada}
                  checked={s.tipoAlojamientoId === tipoAlojamientoId}
                  onChange={() => dispatch({ tipo: 'seleccion', campo: 'tipoAlojamientoId', valor: tipoAlojamientoId })}
                  className="mt-1 size-5 accent-[var(--color-eucalipto)]" />
                <span className="flex-1">
                  <span className="block font-semibold">{a!.nombre}</span>
                  <span className="block text-paso">{T.estados[est]}</span>
                  {Number(s.cantidadPersonas) > a!.capacidad ? (
                    <span className="block text-paso">{T.capacidadMaxima(a!.capacidad)}</span>
                  ) : null}
                </span>
                <PrecioFechas alojamiento={a!} llegada={s.fechaLlegada} salida={s.fechaSalida} personas={Number(s.cantidadPersonas)} className="max-w-[14rem] text-right" />
              </label>
            );
          })}
        </div>
      </fieldset>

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
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" onClick={() => dispatch({ tipo: 'ir', paso: 1 })} className="boton boton-secundario text-eucalipto">
          {T.cambiarFechas}
        </button>
        <button type="button" disabled={!puedeSeguir} onClick={() => dispatch({ tipo: 'ir', paso: 3 })} className="boton boton-primario">
          {T.continuar}
        </button>
      </div>
    </div>
  );
}
