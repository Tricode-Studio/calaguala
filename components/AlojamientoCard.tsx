import { ruta, type Idioma } from '@/lib/i18n/idioma';
import { textos } from '@/lib/i18n/textos';
import Link from 'next/link';
import { altDe } from '@/lib/alt';
import type { Alojamiento, Extensiones } from '@/lib/types';
import { SelectorVariantes } from './SelectorVariantes';
import { GaleriaMarco } from './ui/GaleriaMarco';
import { IconoCheck } from './ui/Iconos';
import { RichText } from './ui/RichText';

export function AlojamientoCard({ alojamiento: a, ext, idioma }: { alojamiento: Alojamiento; ext: Extensiones; idioma: Idioma }) {
  const T = textos(idioma);
  const idTitulo = `aloj-${a.slug}`;
  const fotos = a.fotos.map((src) => ({ src, alt: '' }));
  // Los precios no se muestran acá: aparecen al elegir las fechas en /reservar.
  // Una etiqueta del CMS que hable de tarifa quedaría suelta sin el número.
  const etiqueta = a.etiquetaCapacidad && !/tarifa|precio|rate|price|preço/i.test(a.etiquetaCapacidad) ? a.etiquetaCapacidad : null;
  return (
    <article aria-labelledby={idTitulo} className="flex h-full flex-col">
      {a.variantes?.length ? (
        <SelectorVariantes
          idGrupo={`variante-${a.slug}`}
          variantes={a.variantes.map((v) => ({
            nombre: v.nombre,
            foto: v.foto,
            alt: altDe(ext, v.foto, `${a.nombre}, ${v.nombre}`),
          }))}
        />
      ) : (
        <GaleriaMarco
          etiquetaRegion={T.fotos.de(a.nombre)}
          fotos={fotos.map((f) => ({ ...f, alt: altDe(ext, f.src, a.nombre) }))}
        />
      )}

      <h3 id={idTitulo} className="mt-5">{a.nombre}</h3>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-tinta-suave">
        <span>{etiqueta ?? (a.capacidad === 1 ? T.alojamiento.paraUna : T.alojamiento.hasta(a.capacidad))}</span>
      </p>
      <p className="mt-2 text-paso text-tinta-suave">{T.alojamiento.verPrecio}</p>
      <RichText html={a.descripcion} className="mt-4" />

      {a.caracteristicas.length ? (
        <ul className="mt-5 space-y-1.5 text-paso">
          {a.caracteristicas.map((c) => (
            <li key={c} className="border-l-2 border-arena-oscura pl-3">{c}</li>
          ))}
        </ul>
      ) : null}

      <h4 className="mt-6 font-semibold text-eucalipto">{T.alojamiento.incluye}</h4>
      <ul className="mt-2 space-y-1.5 text-paso">
        {a.incluye.map((i) => (
          <li key={i} className="flex gap-2">
            <span className="text-eucalipto-suave"><IconoCheck /></span>
            {i}
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-7">
        <Link
          href={ruta(`/reservar?tipo=${encodeURIComponent(a.slug)}`, idioma)}
          className="boton boton-primario w-full"
          aria-label={T.alojamiento.consultarPara(a.nombre)}
        >
          {T.alojamiento.consultar}
        </Link>
      </div>
    </article>
  );
}
