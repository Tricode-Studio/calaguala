'use client';

import { useTextos } from '@/lib/i18n/contexto';

/** El recordatorio que acompaña TODO el flujo: solicitud ≠ reserva confirmada. */
export function AvisoSolicitud({ texto, tiempoRespuesta }: { texto: string; tiempoRespuesta?: string }) {
  const T = useTextos().aviso;
  return (
    <p className="flex items-start gap-3 rounded-[var(--radius-control)] bg-lavanda/60 px-4 py-3 text-paso leading-snug text-mar">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="mt-0.5 shrink-0">
        <circle cx="12" cy="12" r="9" /><path d="M12 8v5m0 3h.01" strokeLinecap="round" />
      </svg>
      <span>
        <strong className="font-semibold">{texto}</strong>
        {' '}
        {tiempoRespuesta ? `${T.revisa} ${tiempoRespuesta}` : T.revisaYConfirma}
      </span>
    </p>
  );
}
