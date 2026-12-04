import { LaPaloma } from '@/components/paginas/LaPaloma';
import { metadataLaPaloma } from '@/lib/i18n/metadata';

export const revalidate = 300;
export const generateMetadata = () => metadataLaPaloma('pt');

export default function Page() {
  return <LaPaloma idioma="pt" />;
}
