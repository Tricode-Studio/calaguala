'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Idioma } from './idioma';
import { textos } from './textos';

const IdiomaCtx = createContext<Idioma>('es');

export function IdiomaProvider({ idioma, children }: { idioma: Idioma; children: ReactNode }) {
  return <IdiomaCtx.Provider value={idioma}>{children}</IdiomaCtx.Provider>;
}

export const useIdioma = (): Idioma => useContext(IdiomaCtx);
export const useTextos = () => textos(useContext(IdiomaCtx));
