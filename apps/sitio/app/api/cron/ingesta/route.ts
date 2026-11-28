/**
 * La tarea programada de la ingesta. La llama Vercel (vercel.json):
 *   cada 5 minutos  → modo vivo: solo las ligas con algo en juego
 *   cada 6 horas    → ?modo=completo: el calendario entero de las seis
 *
 * Vercel firma cada llamada con `Authorization: Bearer $CRON_SECRET`; sin eso
 * la ruta contesta 401 y no gasta ni una petición de API-Sports.
 */
import { baseDelEntorno, correr } from "@jaffett23/ingesta";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || req.headers.get("authorization") !== `Bearer ${secreto}`) {
    return Response.json({ error: "no_autorizado" }, { status: 401 });
  }
  const modo = new URL(req.url).searchParams.get("modo") === "completo" ? "completo" : "vivo";
  try {
    const r = await correr(baseDelEntorno(), modo);
    const fallas = r.ligas.filter((l) => l.error);
    const sinDetalle = r.detalles.errores.length > 0;
    // Un 500 deja la corrida marcada en el registro de Vercel; los detalles van en la bitácora.
    return Response.json(r, { status: fallas.length || sinDetalle ? 500 : 200 });
  } catch (e) {
    return Response.json({ modo, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
