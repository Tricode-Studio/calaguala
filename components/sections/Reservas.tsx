import { ruta, type Idioma } from '@/lib/i18n/idioma';
import Link from 'next/link';
import type { Extensiones, ReservasInfo } from '@/lib/types';
import { AvisoSolicitud } from '../ui/AvisoSolicitud';
import { RichText } from '../ui/RichText';

export function Reservas({ info, ext, idioma }: { info: ReservasInfo; ext: Extensiones; idioma: Idioma }) {
  return (
    <section id="reservas" aria-labelledby="h-reservas" className="seccion">
      <div className="contenedor grid gap-12 md:grid-cols-2">
        <div>
          <h2 id="h-reservas">{ext.secciones.reservas.titulo}</h2>
          <RichText html={info.textoExplicativo} className="mt-6 text-lead leading-relaxed" />
          <div className="mt-6">
            <AvisoSolicitud texto={info.avisoSolicitud} tiempoRespuesta={ext.tiempoRespuesta} />
          </div>
          <Link href={ruta('/reservar', idioma)} className="boton boton-primario mt-8">
            {info.boton}
          </Link>
        </div>
        {/* Numeración con sentido: es un proceso de 4 pasos */}
        <ol className="space-y-6 md:pt-2">
          {info.pasos.map((p, i) => (
            <li key={p} className="flex gap-5">
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-arena font-display text-xl text-tinta">
                {i + 1}
              </span>
              <p className="pt-2">{p}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
