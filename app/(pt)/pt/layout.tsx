import { RaizHtml, viewportSitio } from '@/components/RaizHtml';
import { metadataSitio } from '@/lib/i18n/metadata';

export const viewport = viewportSitio;
export const generateMetadata = () => metadataSitio('pt');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RaizHtml idioma="pt">{children}</RaizHtml>;
}
