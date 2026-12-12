'use client';

import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { useEffect, useState, type FormEvent } from 'react';
import { hoyISO, sumarDias } from '@/lib/fechas';
import { formatoPesos } from '@/lib/precio';
import { alojamientosParaPersonas, totalEstimado } from '@/lib/reserva';
import { MAX_ALOJAMIENTOS, MAX_PERSONAS, schemas } from '@/lib/schemas';
import type { RespuestaDisponibilidad } from '@/lib/types';
import { Campo } from './Campo';
import { PrecioFechas } from './PrecioFechas';
import { useFlujoReserva } from './FlujoReservaContext';
import { useValidacion } from './useValidacion';

export function PasoSeleccion() {
  const idioma = useIdioma();
  const T = useTextos().reserva;
  const { estado, dispatch, config } = useFlujoReserva();
  const s = estado.seleccion;
  const v = useValidacion(schemas(idioma).seleccionSchema, s);
  const [cargando, setCargando] = useState(false);
  const [errorRed, setErrorRed] = useState<string | null>(null);
  const hoy = hoyISO();
  const hayFechas = Boolean(s.fechaLlegada >= hoy && s.fechaSalida > s.fechaLlegada);
  const varios = s.lineas.length > 1;

  const fecha = (campo: 'fechaLlegada' | 'fechaSalida') => (valor: string) => dispatch({ tipo: 'fechas', campo, valor });

  // Si al cambiar la cantidad de personas se oculta el alojamiento elegido, se des-elige.
  useEffect(() => {
    for (const l of s.lineas) {
      const visibles = alojamientosParaPersonas(config.alojamientos, Number(l.cantidadPersonas) || 0);
      if (l.tipoAlojamientoId && !visibles.some((a) => a.id === l.tipoAlojamientoId)) {
        dispatch({ tipo: 'linea', clave: l.clave, campo: 'tipoAlojamientoId', valor: '' });
      }
    }
  }, [s.lineas, config.alojamientos, dispatch]);

  const lineasNumericas = s.lineas.map((l) => ({
    tipoAlojamientoId: l.tipoAlojamientoId,
    cantidadPersonas: Number(l.cantidadPersonas) || 0,
  }));
  const total =
    varios && hayFechas && lineasNumericas.every((l) => l.cantidadPersonas >= 1 && l.tipoAlojamientoId)
      ? totalEstimado(lineasNumericas, config.alojamientos, s.fechaLlegada, s.fechaSalida)
      : null;

  async function consultar(e: FormEvent) {
    e.preventDefault();
    v.marcarIntento();
    if (!v.esValido) {
      if (v.primerError) document.getElementById(`sel-${v.primerError}`)?.focus();
      return;
    }
    setCargando(true);
    setErrorRed(null);
    try {
      const params = new URLSearchParams({
        fechaLlegada: s.fechaLlegada,
        fechaSalida: s.fechaSalida,
        lineas: s.lineas.map((l) => `${l.tipoAlojamientoId}:${l.cantidadPersonas}`).join(','),
      });
      const res = await fetch(`/api/disponibilidad?${params}`);
      if (!res.ok) throw new Error();
      dispatch({ tipo: 'disponibilidad', valor: (await res.json()) as RespuestaDisponibilidad });
    } catch {
      setErrorRed(T.errorConsulta);
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={consultar} noValidate aria-busy={cargando} className="space-y-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo id="sel-fechaLlegada" label={T.llegada} error={v.errorDe('fechaLlegada')}>
          {(p) => (
            <input {...p} type="date" className="campo" min={hoy} value={s.fechaLlegada}
              onChange={(e) => fecha('fechaLlegada')(e.target.value)} onBlur={() => v.tocar('fechaLlegada')} />
          )}
        </Campo>
        <Campo id="sel-fechaSalida" label={T.salida} error={v.errorDe('fechaSalida')}>
          {(p) => (
            <input {...p} type="date" className="campo" min={s.fechaLlegada ? sumarDias(s.fechaLlegada, 1) : sumarDias(hoy, 1)}
              value={s.fechaSalida} onChange={(e) => fecha('fechaSalida')(e.target.value)} onBlur={() => v.tocar('fechaSalida')} />
          )}
        </Campo>
      </div>

      {s.lineas.map((l, i) => {
        const personas = Number(l.cantidadPersonas) || 0;
        const visibles = alojamientosParaPersonas(config.alojamientos, personas);
        const campoPersonas = `lineas.${i}.cantidadPersonas`;
        const campoTipo = `lineas.${i}.tipoAlojamientoId`;
        const setLinea = (campo: 'cantidadPersonas' | 'tipoAlojamientoId') => (valor: string) =>
          dispatch({ tipo: 'linea', clave: l.clave, campo, valor });
        return (
          <div key={l.clave}
            className={varios ? 'space-y-6 rounded-[var(--radius-control)] border-[1.5px] border-arena-oscura/70 p-4 sm:p-5' : 'space-y-7'}>
            {varios ? (
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-eucalipto">{T.alojamientoN(i + 1)}</h3>
                <button type="button" aria-label={T.quitarAlojamientoN(i + 1)}
                  onClick={() => dispatch({ tipo: 'quitar-linea', clave: l.clave })}
                  className="min-h-11 px-2 text-paso text-eucalipto underline underline-offset-2">
                  {T.quitarAlojamiento}
                </button>
              </div>
            ) : null}

            <Campo id={`sel-${campoPersonas}`} label={T.personasCampo} error={v.errorDe(campoPersonas)}>
              {(p) => (
                <div className="flex items-center gap-2">
                  <button type="button" aria-label={T.menos} disabled={personas <= 1}
                    onClick={() => { setLinea('cantidadPersonas')(String(Math.max(1, personas - 1))); v.tocar(campoPersonas); }}
                    className="boton boton-secundario size-11 !p-0 text-eucalipto">−</button>
                  <input {...p} type="number" inputMode="numeric" min={1} max={MAX_PERSONAS} className="campo w-20 text-center"
                    value={l.cantidadPersonas} onChange={(e) => setLinea('cantidadPersonas')(e.target.value)} onBlur={() => v.tocar(campoPersonas)} />
                  <button type="button" aria-label={T.mas} disabled={personas >= MAX_PERSONAS}
                    onClick={() => { setLinea('cantidadPersonas')(String(Math.min(MAX_PERSONAS, personas + 1))); v.tocar(campoPersonas); }}
                    className="boton boton-secundario size-11 !p-0 text-eucalipto">+</button>
                </div>
              )}
            </Campo>

            <fieldset id={`sel-${campoTipo}`} tabIndex={-1} className="outline-none"
              aria-describedby={v.errorDe(campoTipo) ? `sel-tipo-error-${l.clave}` : undefined}>
              <legend className="mb-2 font-semibold text-eucalipto">{T.tipo}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {visibles.map((a) => {
                  const noEntra = personas > a.capacidad;
                  return (
                    <label key={a.id}
                      className="flex min-h-14 cursor-pointer flex-col justify-center rounded-[var(--radius-control)] border-[1.5px] border-arena-oscura bg-nieve px-4 py-3 has-[:checked]:border-eucalipto has-[:checked]:bg-arena has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-mar">
                      <input type="radio" name={`tipo-${l.clave}`} value={a.id} className="sr-only"
                        checked={l.tipoAlojamientoId === a.id}
                        onChange={() => { setLinea('tipoAlojamientoId')(a.id); v.tocar(campoTipo); }} />
                      <span className="font-semibold">{a.nombre}</span>
                      <span className="text-paso text-tinta-suave">
                        {T.capacidad(a.capacidad)}
                        {noEntra ? T.noAlcanza : ''}
                      </span>
                      {hayFechas && !noEntra && personas >= 1 ? (
                        <PrecioFechas alojamiento={a} llegada={s.fechaLlegada} salida={s.fechaSalida} personas={personas} className="mt-1" />
                      ) : null}
                    </label>
                  );
                })}
              </div>
              {v.errorDe(campoTipo) ? <p id={`sel-tipo-error-${l.clave}`} className="mensaje-error" role="alert">{v.errorDe(campoTipo)}</p> : null}
            </fieldset>
          </div>
        );
      })}

      {s.lineas.length < MAX_ALOJAMIENTOS ? (
        <button type="button" onClick={() => dispatch({ tipo: 'agregar-linea' })}
          className="boton boton-secundario text-eucalipto">
          {T.agregarAlojamiento}
        </button>
      ) : (
        <p className="text-paso text-tinta-suave">{T.maximoAlojamientos(MAX_ALOJAMIENTOS)}</p>
      )}

      <div aria-live="polite" className="space-y-2">
        {total !== null ? <p className="font-semibold text-eucalipto">{T.totalGeneral(formatoPesos(total, idioma))}</p> : null}
        <p className="text-paso text-tinta-suave">{hayFechas ? T.preciosParaFechas : T.elegiFechas}</p>
      </div>

      {errorRed ? <p role="alert" className="rounded-[var(--radius-control)] bg-[#f6e3df] px-4 py-3 text-[#7d261d]">{errorRed}</p> : null}

      <button type="submit" disabled={cargando} className="boton boton-primario w-full sm:w-auto">
        {cargando ? <><Spinner /> {T.consultando}</> : T.consultar}
      </button>
      <p className="sr-only" aria-live="polite">{cargando ? T.consultandoLector : ''}</p>
    </form>
  );
}

export function Spinner() {
  return <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}
