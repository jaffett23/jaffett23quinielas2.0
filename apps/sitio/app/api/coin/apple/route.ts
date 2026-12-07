/**
 * POST /api/coin/apple · App Store Server Notifications V2.
 * La dirección se pone en App Store Connect → la app → Información de la app → Notificaciones del
 * servidor de App Store (producción y Sandbox): https://jaffett23.com/api/coin/apple
 *
 * El cuerpo es { signedPayload }, firmado por Apple: sin firma válida no se hace nada, así que la
 * ruta no necesita secreto. ONE_TIME_CHARGE acredita (por si la app se cerró antes de avisar);
 * REFUND y REVOKE reembolsan. Contestar algo distinto de 200 hace que Apple reintente.
 */
import { accionAvisoApple, revisarApple } from "../../../../lib/coin-tiendas";
import { acreditar, avisoApple, ErrorCoin, reembolsar } from "../../../../lib/coin-servidor";

export async function POST(req: Request) {
  let firmado: unknown;
  try { firmado = ((await req.json()) as { signedPayload?: unknown }).signedPayload; } catch { /* abajo */ }
  if (typeof firmado !== "string" || firmado.length > 100_000) return Response.json({ error: "solicitud" }, { status: 400 });

  try {
    const { tipo, transaccion } = await avisoApple(firmado);
    const accion = accionAvisoApple(tipo);
    if (accion === "ignorar" || !transaccion) {
      if (tipo === "REFUND_REVERSED") console.warn(`coin/apple REFUND_REVERSED ${transaccion?.transactionId}: revisar a mano`);
      return Response.json({ accion: "ignorar", tipo });
    }
    if (accion === "reembolsar") {
      if (!transaccion.transactionId) return Response.json({ accion: "ignorar", tipo });
      const r = await reembolsar("apple", transaccion.transactionId);
      console.info(`coin/apple ${tipo} ${transaccion.transactionId}: ${r.estado}`);
      return Response.json({ accion, ...r });
    }
    const revision = revisarApple(transaccion, null);
    if (!revision.ok) return Response.json({ accion: "ignorar", tipo, rechazo: revision.rechazo });
    const r = await acreditar(revision.compra);
    return Response.json({ accion, nueva: r.nueva });
  } catch (e) {
    const err = e instanceof ErrorCoin ? e : new ErrorCoin("base", 500, String(e));
    console.error(`coin/apple ${err.codigo}: ${err.message}`);
    // Una firma que no vale no se reintenta; lo demás, sí.
    return Response.json({ error: err.codigo }, { status: err.codigo === "firma" ? 400 : err.estado });
  }
}
