import { Reservar } from '@/components/paginas/Reservar';
import { metadataReservar } from '@/lib/i18n/metadata';

export const generateMetadata = () => metadataReservar('pt');

export default function Page({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  return <Reservar idioma="pt" searchParams={searchParams} />;
}
