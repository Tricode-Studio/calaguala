'use client';

import { useTextos } from '@/lib/i18n/contexto';
import Image from '@/components/ui/Img';

interface Props {
  src: string;
  alt: string;
  /** Relación de aspecto del contenedor, evita CLS. Default: retrato 9/16. */
  aspecto?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}

export function Foto({ src, alt, aspecto = '9 / 16', sizes = '(min-width: 768px) 33vw, 80vw', priority, className = '' }: Props) {
  const T = useTextos().fotos;
  return (
    <div
      data-foto={src}
      data-foto-alt={alt}
      tabIndex={0}
      role="button"
      aria-label={T.ampliarCon(alt)}
      className={`relative cursor-zoom-in overflow-hidden foco-foto bg-arena ${className}`}
      style={{ aspectRatio: aspecto }}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        loading={priority ? undefined : 'lazy'}
        className="object-cover"
      />
    </div>
  );
}
