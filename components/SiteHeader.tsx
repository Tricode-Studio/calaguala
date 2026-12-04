import Image from '@/components/ui/Img';
import Link from 'next/link';
import { ruta, type Idioma } from '@/lib/i18n/idioma';
import { textos } from '@/lib/i18n/textos';
import { CambiarIdioma } from './CambiarIdioma';
import { MenuMovil } from './MenuMovil';

/** Header sticky con fondo sólido de la paleta. */
export function SiteHeader({ idioma }: { idioma: Idioma }) {
  const T = textos(idioma).nav;
  const enlaces = [
    { href: ruta('/#alojamiento', idioma), label: T.alojamiento },
    { href: ruta('/#experiencias', idioma), label: T.experiencias },
    { href: ruta('/la-paloma', idioma), label: T.laPaloma },
    { href: ruta('/#faq', idioma), label: T.preguntas },
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-arena bg-cal/95 text-eucalipto backdrop-blur">
      <div className="contenedor flex items-center justify-between gap-2 !px-3 py-2 sm:gap-4 sm:!px-[clamp(1.25rem,4vw,2.5rem)] lg:py-3">
        <Link href={ruta('/', idioma)} className="flex min-w-0 items-center gap-2" aria-label={T.inicio}>
          {/* El emblema viene sobre fondo crema y sin transparencia: recortado
              en círculo funciona como chapa. */}
          <Image src="/logo.webp" alt="" aria-hidden="true" width={40} height={40} priority className="size-10 rounded-full" />
          {/* En pantallas de menos de 360 px no entra junto a los botones; queda el emblema. */}
          <span className="hidden font-display text-lg leading-none min-[360px]:inline sm:text-2xl">Calaguala</span>
        </Link>
        <nav aria-label={T.principal} className="hidden lg:block">
          <ul className="flex gap-1">
            {enlaces.map((e) => (
              <li key={e.href}>
                <a href={e.href} className="inline-flex min-h-11 items-center rounded-full px-3 hover:underline hover:underline-offset-4">
                  {e.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-1">
          <CambiarIdioma />
          <Link href={ruta('/reservar', idioma)} className="boton boton-primario !px-3 text-paso sm:!px-4">
            <span className="sm:hidden">{T.reservarCorto}</span>
            <span className="hidden sm:inline">{T.solicitaReserva}</span>
          </Link>
          <MenuMovil enlaces={enlaces} />
        </div>
      </div>
    </header>
  );
}
