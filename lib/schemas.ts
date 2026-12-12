import { z } from 'zod';
import { hoyISO } from './fechas';
import type { Idioma } from './i18n/idioma';
import { textos } from './i18n/textos';

// ════════════════════════════════════════════════════════════════════════
// Formulario de solicitud de reserva
// ════════════════════════════════════════════════════════════════════════
const fechaISO = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_PERSONAS = 8;
/** Cuántos alojamientos se pueden pedir en una misma solicitud. */
export const MAX_ALOJAMIENTOS = 6;

/** Las mismas reglas con los mensajes en el idioma pedido. */
function crearSchemas(idioma: Idioma) {
  const m = textos(idioma).validacion;

  /** Un alojamiento pedido: qué tipo y para cuántas personas. */
  const lineaSchema = z.object({
    cantidadPersonas: z.coerce
      .number({ invalid_type_error: m.personasTipo })
      .int(m.personasEntero)
      .min(1, m.personasMin)
      .max(MAX_PERSONAS, m.personasMax(MAX_PERSONAS)),
    tipoAlojamientoId: z.string().min(1, m.alojamiento),
  });

  const seleccionBase = z.object({
    fechaLlegada: z.string().regex(fechaISO, m.llegada),
    fechaSalida: z.string().regex(fechaISO, m.salida),
    lineas: z.array(lineaSchema).min(1, m.lineasMin).max(MAX_ALOJAMIENTOS, m.lineasMax(MAX_ALOJAMIENTOS)),
  });

  function validarFechas(d: { fechaLlegada: string; fechaSalida: string }, ctx: z.RefinementCtx) {
    if (!fechaISO.test(d.fechaLlegada) || !fechaISO.test(d.fechaSalida)) return;
    if (d.fechaLlegada < hoyISO()) {
      ctx.addIssue({ code: 'custom', path: ['fechaLlegada'], message: m.llegadaPasada });
    }
    if (d.fechaSalida <= d.fechaLlegada) {
      ctx.addIssue({ code: 'custom', path: ['fechaSalida'], message: m.salidaPosterior });
    }
  }

  const datosHuespedSchema = z.object({
    nombre: z
      .string()
      .trim()
      .min(2, m.nombre)
      .max(120, m.nombreLargo)
      .refine((v) => !/[\u0000-\u001F\u007F]/.test(v), { message: m.nombreRaro }),
    email: z.string().trim().email(m.email).max(254, m.emailLargo),
    whatsapp: z
      .string()
      .trim()
      .refine((v) => /^\+?[\d\s()-]+$/.test(v) && v.replace(/\D/g, '').length >= 8, { message: m.whatsapp }),
    comentarios: z.string().trim().max(1000, m.comentarios).optional().or(z.literal('')),
  });

  return {
    seleccionSchema: seleccionBase.superRefine(validarFechas),
    datosHuespedSchema,
    /** Lo que valida el endpoint propio antes de hablar con el CMS. */
    solicitudReservaSchema: seleccionBase.merge(datosHuespedSchema).superRefine(validarFechas),
    seleccionBase,
  };
}

type Schemas = ReturnType<typeof crearSchemas>;

const POR_IDIOMA: Record<Idioma, Schemas> = { es: crearSchemas('es'), en: crearSchemas('en'), pt: crearSchemas('pt') };

export const schemas = (idioma: Idioma): Schemas => POR_IDIOMA[idioma];

export type SeleccionInput = z.infer<Schemas['seleccionBase']>;
export type DatosHuespedInput = z.infer<Schemas['datosHuespedSchema']>;

/** Convierte un ZodError en { campo: primerMensaje } para mostrar junto a cada input. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    // Los campos anidados quedan como «lineas.0.tipoAlojamientoId».
    const campo = issue.path.length ? issue.path.join('.') : '_';
    if (!out[campo]) out[campo] = issue.message;
  }
  return out;
}
