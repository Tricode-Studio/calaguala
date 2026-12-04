import type { Idioma } from '@/lib/i18n/idioma';
import { textos } from '@/lib/i18n/textos';
import { traducirAlojamientos, traducirConfig, traducirExtensiones, traducirPreguntas, traducirRecomendaciones } from '@/lib/i18n/traducir';
import { JsonLd } from '@/components/JsonLd';
import { SiteHeader } from '@/components/SiteHeader';
import { WhatsAppFlotante } from '@/components/WhatsAppFlotante';
import { Alojamientos } from '@/components/sections/Alojamientos';
import { Contacto } from '@/components/sections/Contacto';
import { Experiencias } from '@/components/sections/Experiencias';
import { Faq } from '@/components/sections/Faq';
import { Hero } from '@/components/sections/Hero';
import { InformacionPractica } from '@/components/sections/InformacionPractica';
import { Instalaciones } from '@/components/sections/Instalaciones';
import { Introduccion } from '@/components/sections/Introduccion';
import { Recomendaciones } from '@/components/sections/Recomendaciones';
import { Reservas } from '@/components/sections/Reservas';
import { Ubicacion } from '@/components/sections/Ubicacion';
import { altDe } from '@/lib/alt';
import { getContenidoLanding } from '@/lib/cms';

export async function Inicio({ idioma }: { idioma: Idioma }) {
  const contenido = await getContenidoLanding();
  const config = traducirConfig(contenido.config, idioma);
  const alojamientos = traducirAlojamientos(contenido.alojamientos, idioma);
  const faq = traducirPreguntas(contenido.faq, idioma);
  const recomendaciones = traducirRecomendaciones(contenido.recomendaciones, idioma);
  const ext = traducirExtensiones(contenido.extensiones, idioma);

  return (
    <>
      <JsonLd idioma={idioma} config={config} ext={ext} alojamientos={alojamientos} faq={faq} />
      <a href="#introduccion" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-20 focus:z-50 focus:rounded-full focus:bg-cal focus:px-4 focus:py-3">
        {textos(idioma).saltarContenido}
      </a>
      <SiteHeader idioma={idioma} />
      <main>
        <Hero idioma={idioma} hero={config.heroConfig} alt={altDe(ext, config.heroConfig.imagenFondo, 'Playa Anaconda')} />
        <Introduccion idioma={idioma} intro={config.introduccion} ext={ext} />
        <Ubicacion idioma={idioma} ubicacion={config.ubicacion} ext={ext} />
        <Alojamientos idioma={idioma} alojamientos={alojamientos} ext={ext} />
        <Instalaciones idioma={idioma} instalaciones={config.instalaciones} ext={ext} />
        <InformacionPractica idioma={idioma} info={config.informacionPractica} ext={ext} />
        <Experiencias idioma={idioma} ext={ext} />
        <Recomendaciones idioma={idioma} items={recomendaciones} ext={ext} />
        <Reservas idioma={idioma} info={config.reservasInfo} ext={ext} />
        <Faq items={faq} ext={ext} />
      </main>
      <Contacto idioma={idioma} contacto={config.contacto} ubicacion={config.ubicacion} ext={ext} />
      <WhatsAppFlotante numero={config.contacto.whatsapp} />
    </>
  );
}
