'use client';

import { usePathname } from 'next/navigation';
import type { MouseEvent } from 'react';
import { useIdioma, useTextos } from '@/lib/i18n/contexto';
import { rutaEnOtroIdioma } from '@/lib/i18n/idioma';

/** Lleva a la misma página en el otro idioma, conservando `?tipo=` y el `#`. */
export function CambiarIdioma() {
  const idioma = useIdioma();
  const T = useTextos().cambiarIdioma;
  const destino = rutaEnOtroIdioma(usePathname() ?? '/', idioma);

  function ir(e: MouseEvent) {
    // Clic con modificadores (abrir en otra pestaña): que lo resuelva el navegador.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.location.assign(destino + window.location.search + window.location.hash);
  }

  return (
    <a
      href={destino}
      onClick={ir}
      hrefLang={T.codigo}
      lang={T.codigo}
      aria-label={`${T.corto} — ${T.largo}`}
      title={T.largo}
      className="inline-flex min-h-11 min-w-10 items-center justify-center rounded-full text-paso font-semibold hover:bg-arena/60"
    >
      <span aria-hidden="true" className="rounded-full border border-current px-2 py-0.5">
        {T.corto}
      </span>
    </a>
  );
}
