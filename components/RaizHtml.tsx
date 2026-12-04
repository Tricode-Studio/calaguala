import { Figtree, Young_Serif } from 'next/font/google';
import type { Viewport } from 'next';
import { VisorFoto } from '@/components/ui/VisorFoto';
import { CreditoTricode } from '@/components/CreditoTricode';
import { IdiomaProvider } from '@/lib/i18n/contexto';
import { CODIGO, type Idioma } from '@/lib/i18n/idioma';
import '@/app/globals.css';

// next/font: self-hosting + preload + font-display: swap
const youngSerif = Young_Serif({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-young-serif',
});
const figtree = Figtree({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-figtree',
});

export const viewportSitio: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#2F6675',
};

/** `<html>` común: cada idioma tiene su layout raíz para declarar su `lang`. */
export function RaizHtml({ idioma, children }: { idioma: Idioma; children: React.ReactNode }) {
  return (
    <html lang={idioma === 'pt' ? CODIGO.pt : idioma} className={`${youngSerif.variable} ${figtree.variable}`}>
      <body>
        <IdiomaProvider idioma={idioma}>
          {children}
          <CreditoTricode />
          <VisorFoto />
        </IdiomaProvider>
      </body>
    </html>
  );
}
