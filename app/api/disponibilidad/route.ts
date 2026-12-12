import { NextResponse, type NextRequest } from 'next/server';
import { cuposLibres, getAlojamientosParaReserva, getEstadiasConfirmadas } from '@/lib/cms';
import { erroresPorCampo, schemas } from '@/lib/schemas';
import type { EstadoDisponibilidad, OpcionDisponibilidad, RespuestaDisponibilidad } from '@/lib/types';

/**
 * Proxy server-side de disponibilidad. La lógica de negocio no llega al cliente.
 *
 * Disponible = cupos del alojamiento − estadías CONFIRMADAS en el CMS que se
 * solapan con las fechas pedidas. Si se piden varios alojamientos del mismo tipo,
 * tienen que quedar tantos cupos libres como alojamientos pedidos. Sin conexión con el CMS no inventa nada:
 * marca todo como "a-confirmar" (salvo lo que no entra por capacidad).
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  // `lineas=idAlojamiento:personas,idAlojamiento:personas` (uno por cada alojamiento pedido).
  const lineasPedidas = (q.get('lineas') ?? '')
    .split(',')
    .filter(Boolean)
    .map((par) => {
      const i = par.lastIndexOf(':');
      return i < 0 ? { tipoAlojamientoId: par, cantidadPersonas: '' } : { tipoAlojamientoId: par.slice(0, i), cantidadPersonas: par.slice(i + 1) };
    });
  const parsed = schemas('es').seleccionSchema.safeParse({
    fechaLlegada: q.get('fechaLlegada') ?? '',
    fechaSalida: q.get('fechaSalida') ?? '',
    lineas: lineasPedidas,
  });
  if (!parsed.success) {
    return NextResponse.json({ errores: erroresPorCampo(parsed.error) }, { status: 400 });
  }
  const sel = parsed.data;
  const { items: alojamientos, origen } = await getAlojamientosParaReserva();

  // Las reservas guardan el id del alojamiento en el CMS: con alojamientos
  // locales (CMS caído) los ids no se corresponden y no se puede calcular.
  let estadias: Awaited<ReturnType<typeof getEstadiasConfirmadas>> = null;
  if (origen === 'cms') {
    try {
      estadias = await getEstadiasConfirmadas(sel.fechaLlegada, sel.fechaSalida);
    } catch (err) {
      console.warn('[disponibilidad] CMS falló, respondo en modo local:', (err as Error).message);
    }
  }

  // Cuántos alojamientos del mismo tipo se piden: hacen falta tantos cupos libres.
  const pedidos = new Map<string, number>();
  for (const l of sel.lineas) pedidos.set(l.tipoAlojamientoId, (pedidos.get(l.tipoAlojamientoId) ?? 0) + 1);

  const lineas: OpcionDisponibilidad[] = sel.lineas.map((l) => {
    const a = alojamientos.find((x) => x.id === l.tipoAlojamientoId);
    let estado: EstadoDisponibilidad;
    if (!a || a.capacidad < l.cantidadPersonas) estado = 'no-disponible';
    else if (!estadias) estado = 'a-confirmar';
    else estado = cuposLibres(a, estadias) >= (pedidos.get(a.id) ?? 1) ? 'disponible' : 'no-disponible';
    return { tipoAlojamientoId: l.tipoAlojamientoId, cantidadPersonas: l.cantidadPersonas, estado };
  });

  const body: RespuestaDisponibilidad = { lineas, origen: estadias ? 'cms' : 'local' };
  return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
