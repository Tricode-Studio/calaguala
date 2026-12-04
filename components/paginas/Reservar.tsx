import type { Idioma } from '@/lib/i18n/idioma';
import { traducirAlojamientos, traducirConfig, traducirExtensiones } from '@/lib/i18n/traducir';
import { SiteHeader } from '@/components/SiteHeader';
import { WhatsAppFlotante } from '@/components/WhatsAppFlotante';
import { FlujoReserva } from '@/components/reserva/FlujoReserva';
import { getAlojamientos, getExtensiones, getLandingConfig } from '@/lib/cms';

export async function Reservar({ idioma, searchParams }: { idioma: Idioma; searchParams: Promise<{ tipo?: string }> }) {
  const [{ tipo }, configEs, alojamientosEs, extEs] = await Promise.all([
    searchParams,
    getLandingConfig(),
    getAlojamientos(),
    getExtensiones(),
  ]);
  const config = traducirConfig(configEs, idioma);
  const alojamientos = traducirAlojamientos(alojamientosEs, idioma);
  const ext = traducirExtensiones(extEs, idioma);
  const tipoInicialId = alojamientos.find((a) => a.slug === tipo)?.id;

  return (
    <>
      <SiteHeader idioma={idioma} />
      <main className="contenedor max-w-[46rem] py-12 md:py-20">
        <h1 className="text-h2">{ext.reservar.titulo}</h1>
        <p className="mt-3 mb-10 text-lead text-tinta-suave">{ext.reservar.bajada}</p>
        <FlujoReserva
          tipoInicialId={tipoInicialId}
          config={{
            alojamientos,
            avisoSolicitud: config.reservasInfo.avisoSolicitud,
            tiempoRespuesta: ext.tiempoRespuesta,
            whatsapp: config.contacto.whatsapp,
          }}
        />
      </main>
      <WhatsAppFlotante numero={config.contacto.whatsapp} />
    </>
  );
}
