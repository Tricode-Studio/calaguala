'use client';

import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { useState, type FormEvent } from 'react';
import { schemas } from '@/lib/schemas';
import { linkWhatsApp } from '@/lib/whatsapp';
import { Campo } from './Campo';
import { useFlujoReserva, type Datos } from './FlujoReservaContext';
import { mensajeSolicitud } from './mensaje';
import { Spinner } from './PasoSeleccion';
import { useValidacion } from './useValidacion';

type ErrorEnvio =
  | 'CMS_NO_CONECTADO'
  | 'CMS_ERROR'
  | 'CMS_ERROR_PARCIAL'
  | 'DEMASIADAS_SOLICITUDES'
  | 'BODY_DEMASIADO_GRANDE'
  | 'RED'
  | null;

export function PasoDatos() {
  const idioma = useIdioma();
  const T = useTextos().reserva;
  const { estado, dispatch, config } = useFlujoReserva();
  const { datos: d, seleccion: s } = estado;
  const v = useValidacion(schemas(idioma).datosHuespedSchema, d);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<ErrorEnvio>(null);
  /** Minutos de espera aproximados (cabecera Retry-After del 429), si vino. */
  const [minutosEspera, setMinutosEspera] = useState<number | null>(null);
  /** Datos del fallo parcial: con esto el envío queda bloqueado para no duplicar entradas. */
  const [parcial, setParcial] = useState<{ solicitud: string; creadas: number; total: number } | null>(null);
  const [erroresServidor, setErroresServidor] = useState<Record<string, string>>({});

  const set = (campo: keyof Datos) => (valor: string) => {
    dispatch({ tipo: 'datos', campo, valor });
    if (erroresServidor[campo]) setErroresServidor(({ [campo]: _, ...resto }) => resto);
  };
  const err = (campo: string) => v.errorDe(campo) ?? erroresServidor[campo];

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (parcial) return;
    v.marcarIntento();
    if (!v.esValido) {
      if (v.primerError) document.getElementById(`dat-${v.primerError}`)?.focus();
      return;
    }
    setEnviando(true);
    setErrorEnvio(null);
    try {
      const res = await fetch('/api/reservas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fechaLlegada: s.fechaLlegada,
          fechaSalida: s.fechaSalida,
          lineas: s.lineas.map((l) => ({ tipoAlojamientoId: l.tipoAlojamientoId, cantidadPersonas: l.cantidadPersonas })),
          ...d,
          idioma,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        codigo?: string;
        errores?: Record<string, string>;
        solicitud?: string;
        creadas?: number;
        total?: number;
      };
      if (res.ok) {
        dispatch({ tipo: 'ir', paso: 4 });
        return;
      }
      if (json.codigo === 'VALIDACION' && json.errores) {
        setErroresServidor(json.errores);
        if (Object.keys(json.errores).some((k) => k.startsWith('fecha') || k.startsWith('lineas'))) {
          dispatch({ tipo: 'ir', paso: 1 });
        }
        return;
      }
      if (res.status === 429 || json.codigo === 'DEMASIADAS_SOLICITUDES') {
        const seg = Number(res.headers.get('Retry-After'));
        setMinutosEspera(Number.isFinite(seg) && seg > 0 ? Math.ceil(seg / 60) : null);
        setErrorEnvio('DEMASIADAS_SOLICITUDES');
        return;
      }
      if (res.status === 413 || json.codigo === 'BODY_DEMASIADO_GRANDE') {
        setErrorEnvio('BODY_DEMASIADO_GRANDE');
        return;
      }
      if (json.codigo === 'CMS_ERROR_PARCIAL') {
        setParcial({
          solicitud: json.solicitud ?? '',
          creadas: json.creadas ?? 0,
          total: json.total ?? s.lineas.length,
        });
        setErrorEnvio('CMS_ERROR_PARCIAL');
        return;
      }
      setErrorEnvio(
        json.codigo === 'CMS_NO_CONECTADO' ? 'CMS_NO_CONECTADO' : 'CMS_ERROR',
      );
    } catch {
      setErrorEnvio('RED');
    } finally {
      setEnviando(false);
    }
  }

  const wa = linkWhatsApp(config.whatsapp, mensajeSolicitud(s, d, config.alojamientos, idioma, parcial?.solicitud || undefined));

  return (
    <form onSubmit={enviar} noValidate aria-busy={enviando} className="space-y-6">
      <Campo id="dat-nombre" label={T.nombre} error={err('nombre')}>
        {(p) => <input {...p} className="campo" autoComplete="name" value={d.nombre} onChange={(e) => set('nombre')(e.target.value)} onBlur={() => v.tocar('nombre')} />}
      </Campo>
      <div className="grid gap-6 sm:grid-cols-2">
        <Campo id="dat-email" label={T.email} error={err('email')}>
          {(p) => <input {...p} type="email" inputMode="email" autoComplete="email" className="campo" value={d.email} onChange={(e) => set('email')(e.target.value)} onBlur={() => v.tocar('email')} />}
        </Campo>
        <Campo id="dat-whatsapp" label={T.whatsappCampo} ayuda={T.whatsappAyuda} error={err('whatsapp')}>
          {(p) => <input {...p} type="tel" inputMode="tel" autoComplete="tel" className="campo" value={d.whatsapp} onChange={(e) => set('whatsapp')(e.target.value)} onBlur={() => v.tocar('whatsapp')} />}
        </Campo>
      </div>
      <Campo id="dat-comentarios" label={T.comentarios} opcional error={err('comentarios')}>
        {(p) => <textarea {...p} rows={4} className="campo" value={d.comentarios} onChange={(e) => set('comentarios')(e.target.value)} onBlur={() => v.tocar('comentarios')} />}
      </Campo>

      {/* Honeypot anti-spam: invisible para personas, tentador para bots */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="dat-sitioWeb">{T.sitioWeb}</label>
        <input id="dat-sitioWeb" name="sitioWeb" tabIndex={-1} autoComplete="off" value={d.sitioWeb} onChange={(e) => set('sitioWeb')(e.target.value)} />
      </div>

      {errorEnvio ? (
        <div role="alert" className="space-y-3 rounded-[var(--radius-control)] bg-[#f6e3df] px-4 py-4 text-[#7d261d]">
          <p>
            {errorEnvio === 'RED'
              ? T.errorRed
              : errorEnvio === 'DEMASIADAS_SOLICITUDES'
                ? T.errorIntentos(minutosEspera)
                : errorEnvio === 'BODY_DEMASIADO_GRANDE'
                  ? T.errorLargo
                  : errorEnvio === 'CMS_ERROR_PARCIAL' && parcial
                    ? T.errorParcial(parcial.solicitud, parcial.creadas, parcial.total)
                    : T.errorEnvio}
          </p>
          {wa ? (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="boton boton-secundario text-[#7d261d]">
              {T.enviarWhatsapp}
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" onClick={() => dispatch({ tipo: 'ir', paso: 2 })} className="boton boton-secundario text-eucalipto">
          {T.volverOpciones}
        </button>
        <button type="submit" disabled={enviando || parcial !== null} className="boton boton-primario">
          {enviando ? <><Spinner /> {T.enviando}</> : T.enviar}
        </button>
      </div>
      <p className="sr-only" aria-live="polite">{enviando ? T.enviandoLector : ''}</p>
    </form>
  );
}
