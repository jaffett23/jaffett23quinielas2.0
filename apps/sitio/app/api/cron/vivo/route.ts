/**
 * La consulta en vivo de cada 30 segundos (D6, 8 de diciembre de 2026). Vercel la llama cada
 * minuto (vercel.json) y la ruta hace dos pasadas separadas por 30 segundos: marcador, estatus
 * y minuto de lo que está en juego, y después las Live Activities y la notificación fija.
 *
 * Se enciende con `funciones_activas.vivo_30s`; apagada contesta al instante sin gastar cupo.
 * Vercel firma cada llamada con `Authorization: Bearer $CRON_SECRET`.
 */
import { baseDelEntorno, correrVivo30, estadoApns } from "@jaffett23/ingesta";

// Una línea por arranque en frío: si la llave de APNs está y firma. Nunca la llave.
let apnsRevisada = false;

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) {
    return Response.json({ error: "no_autorizado" }, { status: 401 });
  }
  if (!apnsRevisada) { apnsRevisada = true; console.log(`[vivo] APNs: ${estadoApns()}`); }
  try {
    const r = await correrVivo30(baseDelEntorno());
    const fallas = r.pasadas.some((p) => "error" in p.ligero || "error" in p.actividades || (p.ligero as { errores?: string[] }).errores?.length);
    return Response.json(r, { status: fallas ? 500 : 200 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
