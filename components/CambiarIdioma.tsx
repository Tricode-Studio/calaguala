'use client';

import { usePathname } from 'next/navigation';
import { useRef, type MouseEvent } from 'react';
import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { CODIGO, IDIOMAS, NOMBRE, rutaEnIdioma } from '@/lib/i18n/idioma';

/**
 * Selector de idioma: lleva a la misma página en el idioma elegido, conservando
 * `?tipo=` y el `#`. Es un <details>, así abre y navega aun sin JavaScript.
 */
export function CambiarIdioma() {
  const idioma = useIdioma();
  const titulo = useTextos().idiomas;
  const pathname = usePathname() ?? '/';
  const caja = useRef<HTMLDetailsElement>(null);

  const cerrar = () => caja.current?.removeAttribute('open');

  function ir(e: MouseEvent, destino: string) {
    // Clic con modificadores (abrir en otra pestaña): que lo resuelva el navegador.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    cerrar();
    window.location.assign(destino + window.location.search + window.location.hash);
  }

  return (
    <details
      ref={caja}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) cerrar();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        cerrar();
        caja.current?.querySelector('summary')?.focus();
      }}
    >
      <summary
        aria-label={`${idioma.toUpperCase()} — ${titulo}`}
        // Safari no enfoca un <summary> al tocarlo; sin foco no habría `blur` que lo cierre.
        onClick={(e) => e.currentTarget.focus()}
        className="flex min-h-11 min-w-10 cursor-pointer list-none items-center justify-center rounded-full text-paso font-semibold hover:bg-arena/60 [&::-webkit-details-marker]:hidden"
      >
        <span aria-hidden="true" className="flex items-center gap-0.5 rounded-full border border-current py-0.5 pl-2 pr-1">
          {idioma.toUpperCase()}
          <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </summary>
      <ul className="absolute right-0 top-full z-40 mt-1 min-w-36 rounded-control border border-arena bg-cal py-1 shadow-lg">
        {IDIOMAS.map((i) => {
          const destino = rutaEnIdioma(pathname, i);
          return (
            <li key={i}>
              <a
                href={destino}
                onClick={(e) => ir(e, destino)}
                hrefLang={CODIGO[i]}
                lang={CODIGO[i]}
                aria-current={i === idioma ? 'true' : undefined}
                className="flex min-h-11 items-center px-4 hover:bg-arena/60 aria-[current]:font-semibold"
              >
                {NOMBRE[i]}
              </a>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
