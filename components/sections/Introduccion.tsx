import type { Idioma } from '@/lib/i18n/idioma';
import { textos } from '@/lib/i18n/textos';
import Image from '@/components/ui/Img';
import { altDe } from '@/lib/alt';
import type { Extensiones, Introduccion as TIntro } from '@/lib/types';
import { TiraFotos } from '../ui/TiraFotos';
import { RichText } from '../ui/RichText';

export function Introduccion({ intro, ext, idioma }: { intro: TIntro; ext: Extensiones; idioma: Idioma }) {
  const T = textos(idioma).fotos;
  const { titulo } = ext.secciones.introduccion;
  return (
    <section id="introduccion" aria-labelledby="h-introduccion" className="seccion sobre-oscuro relative isolate overflow-hidden text-cal">
      {/* El fondo lo controla el campo `introimagen` de la colección `portada` del
          CMS (respaldo local en lib/data.ts). Foto de fondo decorativa. Sin velo (a pedido): si cuesta leer el texto,
          volver a poner un degradado o una sombra en el texto. */}
      <Image
        src={intro.imagenApoyo}
        alt=""
        aria-hidden="true"
        fill
        sizes="100vw"
        className="-z-20 object-cover object-center"
      />
      <div className="contenedor grid gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-start">
        <div>
          <h2 id="h-introduccion" className="text-cal">{titulo}</h2>
          <RichText html={intro.texto} className="mt-6 text-lead leading-relaxed" />
        </div>
        <TiraFotos
          aspecto="3 / 4"
          etiqueta={T.galeriaIntro}
          fotos={ext.galeriaIntroduccion.map((src) => ({ src, alt: altDe(ext, src, T.vidaDePlaya) }))}
        />
      </div>
    </section>
  );
}
