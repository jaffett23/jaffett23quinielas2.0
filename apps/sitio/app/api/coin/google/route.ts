/**
 * POST /api/coin/google?token=… · Real-time developer notifications de Google Play, por un push
 * de Pub/Sub. La suscripción push apunta a https://jaffett23.com/api/coin/google?token=<GOOGLE_RTDN_TOKEN>.
 *
 * El aviso no trae firma propia: el token de la dirección dice que viene de nuestra suscripción,
 * y lo que se acredita se pregunta otra vez a Google con la cuenta de servicio, así que un aviso
 * falso no puede inventar una compra. Una compra anulada (voidedPurchaseNotification) reembolsa.
 * Pub/Sub reintenta todo lo que no sea 2xx.
 */
import { timingSafeEqual } from "node:crypto";
import { leerAvisoGoogle, revisarGoogle } from "../../../../lib/coin-tiendas";
import { acreditar, compraGoogle, consumirGoogle, ErrorCoin, reembolsar } from "../../../../lib/coin-servidor";

function tokenValido(recibido: string | null): boolean {
  const esperado = process.env.GOOGLE_RTDN_TOKEN;
  if (!esperado || !recibido) return false;
  const a = Buffer.from(recibido), b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!tokenValido(new URL(req.url).searchParams.get("token"))) return Response.json({ error: "no_autorizado" }, { status: 401 });

  let cuerpo: unknown = null;
  try { cuerpo = await req.json(); } catch { /* leerAvisoGoogle lo ignora */ }
  const aviso = leerAvisoGoogle(cuerpo);

  try {
    if (aviso.accion === "ignorar") return Response.json(aviso);
    if (aviso.accion === "reembolsar") {
      const r = await reembolsar("google", aviso.token);
      console.info(`coin/google anulada: ${r.estado}`);
      return Response.json({ accion: aviso.accion, ...r });
    }
    const revision = revisarGoogle(await compraGoogle(aviso.producto, aviso.token), aviso.producto, aviso.token, null);
    if (!revision.ok) return Response.json({ accion: "ignorar", rechazo: revision.rechazo });
    const r = await acreditar(revision.compra);
    await consumirGoogle(aviso.producto, aviso.token);
    return Response.json({ accion: aviso.accion, nueva: r.nueva });
  } catch (e) {
    const err = e instanceof ErrorCoin ? e : new ErrorCoin("base", 500, String(e));
    console.error(`coin/google ${err.codigo}: ${err.message}`);
    // Un token que Google no reconoce no se reintenta; lo demás, sí.
    return Response.json({ error: err.codigo }, { status: err.codigo === "firma" ? 200 : err.estado });
  }
}
