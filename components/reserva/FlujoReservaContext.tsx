'use client';

import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import { MAX_ALOJAMIENTOS } from '@/lib/schemas';
import type { Alojamiento, RespuestaDisponibilidad } from '@/lib/types';

export type Paso = 1 | 2 | 3 | 4;

/** Un alojamiento pedido. `clave` identifica la línea en pantalla (no viaja al servidor). */
export interface Linea {
  clave: string;
  cantidadPersonas: string;
  tipoAlojamientoId: string;
}
export interface Seleccion {
  fechaLlegada: string;
  fechaSalida: string;
  lineas: Linea[];
}
export interface Datos {
  nombre: string;
  email: string;
  whatsapp: string;
  comentarios: string;
  sitioWeb: string; // honeypot
}

interface Estado {
  paso: Paso;
  seleccion: Seleccion;
  proximaClave: number;
  disponibilidad: RespuestaDisponibilidad | null;
  datos: Datos;
}

type Accion =
  | { tipo: 'fechas'; campo: 'fechaLlegada' | 'fechaSalida'; valor: string }
  | { tipo: 'linea'; clave: string; campo: 'cantidadPersonas' | 'tipoAlojamientoId'; valor: string }
  | { tipo: 'agregar-linea' }
  | { tipo: 'quitar-linea'; clave: string }
  | { tipo: 'datos'; campo: keyof Datos; valor: string }
  | { tipo: 'disponibilidad'; valor: RespuestaDisponibilidad }
  | { tipo: 'ir'; paso: Paso };

function reducer(s: Estado, a: Accion): Estado {
  switch (a.tipo) {
    case 'fechas':
      return { ...s, seleccion: { ...s.seleccion, [a.campo]: a.valor } };
    case 'linea':
      return {
        ...s,
        seleccion: {
          ...s.seleccion,
          lineas: s.seleccion.lineas.map((l) => (l.clave === a.clave ? { ...l, [a.campo]: a.valor } : l)),
        },
      };
    case 'agregar-linea': {
      if (s.seleccion.lineas.length >= MAX_ALOJAMIENTOS) return s;
      const nueva: Linea = { clave: String(s.proximaClave), cantidadPersonas: '2', tipoAlojamientoId: '' };
      return { ...s, proximaClave: s.proximaClave + 1, seleccion: { ...s.seleccion, lineas: [...s.seleccion.lineas, nueva] } };
    }
    case 'quitar-linea': {
      if (s.seleccion.lineas.length <= 1) return s;
      return { ...s, seleccion: { ...s.seleccion, lineas: s.seleccion.lineas.filter((l) => l.clave !== a.clave) } };
    }
    case 'datos':
      return { ...s, datos: { ...s.datos, [a.campo]: a.valor } };
    case 'disponibilidad':
      return { ...s, disponibilidad: a.valor, paso: 2 };
    case 'ir':
      return { ...s, paso: a.paso };
  }
}

export interface ConfigFlujo {
  alojamientos: Alojamiento[];
  avisoSolicitud: string;
  tiempoRespuesta: string;
  whatsapp: string;
}

interface Ctx {
  estado: Estado;
  dispatch: Dispatch<Accion>;
  config: ConfigFlujo;
}

const FlujoCtx = createContext<Ctx | null>(null);

/** Estado del wizard: vive solo mientras dura el flujo, no persiste entre sesiones. */
export function FlujoReservaProvider({
  config,
  tipoInicialId,
  children,
}: {
  config: ConfigFlujo;
  tipoInicialId?: string;
  children: ReactNode;
}) {
  // Si viene de una tarjeta con un tipo elegido, las personas arrancan a su medida (máx. 2).
  // Las parcelas ('carpa') arrancan con su capacidad exacta: con menos personas la lista
  // mostraría otra parcela y el paso de selección des-elegiría la ficha preseleccionada.
  const inicial = config.alojamientos.find((a) => a.id === tipoInicialId);
  const personasIniciales = inicial
    ? String(Math.max(1, inicial.tipo === 'carpa' ? inicial.capacidad : Math.min(2, inicial.capacidad)))
    : '2';
  const [estado, dispatch] = useReducer(reducer, {
    paso: 1,
    seleccion: {
      fechaLlegada: '',
      fechaSalida: '',
      lineas: [{ clave: '0', cantidadPersonas: personasIniciales, tipoAlojamientoId: tipoInicialId ?? '' }],
    },
    proximaClave: 1,
    disponibilidad: null,
    datos: { nombre: '', email: '', whatsapp: '', comentarios: '', sitioWeb: '' },
  });
  const value = useMemo(() => ({ estado, dispatch, config }), [estado, config]);
  return <FlujoCtx.Provider value={value}>{children}</FlujoCtx.Provider>;
}

export function useFlujoReserva(): Ctx {
  const ctx = useContext(FlujoCtx);
  if (!ctx) throw new Error('useFlujoReserva fuera de FlujoReservaProvider');
  return ctx;
}
