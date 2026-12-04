import { ruta, type Idioma } from '@/lib/i18n/idioma';
import { textos } from '@/lib/i18n/textos';
import Link from 'next/link';
import type { Extensiones, Recomendacion } from '@/lib/types';
import { RecomendacionCard } from '../RecomendacionCard';
import { SeccionEncabezado } from '../ui/SeccionEncabezado';

export function Recomendaciones({ items, ext, idioma }: { items: Recomendacion[]; ext: Extensiones; idioma: Idioma }) {
  const { titulo, bajada } = ext.secciones.recomendaciones;
  if (!items.length) return null;
  return (
    <section id="recomendaciones" aria-labelledby="h-recomendaciones" className="seccion bg-nieve">
      <div className="contenedor">
        <SeccionEncabezado id="h-recomendaciones" titulo={titulo} bajada={bajada} />
        <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => (
            <li key={r.id}>
              <RecomendacionCard recomendacion={r} ext={ext} idioma={idioma} />
            </li>
          ))}
        </ul>
        <div className="mt-12">
          <Link href={ruta('/la-paloma', idioma)} className="boton boton-secundario text-oceano">
            {textos(idioma).recomendacion.descubrir} <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
