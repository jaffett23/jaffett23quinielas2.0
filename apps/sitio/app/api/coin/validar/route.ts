/**
 * POST /api/coin/validar · la app avisa que terminó una compra y pide su Coin.
 *
 *   Authorization: Bearer <token de sesión de Supabase>
 *   { "tienda": "apple", "jws": "<transacción firmada de StoreKit 2>" }
 *   { "tienda": "google", "producto": "coin_10", "token": "<purchaseToken>" }
 *
 * Se verifica con la tienda (la firma de Apple con su certificado raíz; la compra de Google con
 * la Android Publisher API), se comprueba que sea un paquete de Coin para ESTA cuenta y se
 * acredita con coin_acreditar, que es idempotente: repetir la llamada no paga dos veces. La app
 * termina la transacción (finishTransaction) solo cuando esta ruta contesta 200.
 *
 * 200 acreditada (o ya estaba) · 202 pendiente de pago · 401 sin sesión · 400 cuerpo inválido ·
 * 403 de otra cuenta · 409 reembolsada o cancelada · 422 no es de Coin o la firma no vale ·
 * 502 la tienda no contestó (reintentar) · 503 falta configuración.
 */
import { esPaquete, estadoDeRechazo, revisarApple, revisarGoogle } from "../../../../lib/coin-tiendas";
import { acreditar, compraGoogle, consumirGoogle, cuentaDeToken, ErrorCoin, transaccionApple } from "../../../../lib/coin-servidor";

export async function POST(req: Request) {
  const cuenta = await cuentaDeToken(req.headers.get("authorization"));
  if (!cuenta) return Response.json({ error: "no_autorizado" }, { status: 401 });

  let cuerpo: { tienda?: unknown; jws?: unknown; producto?: unknown; token?: unknown };
  try { cuerpo = await req.json(); } catch { return Response.json({ error: "solicitud" }, { status: 400 }); }

  try {
    if (cuerpo.tienda === "apple" && typeof cuerpo.jws === "string" && cuerpo.jws.length < 20_000) {
      const revision = revisarApple(await transaccionApple(cuerpo.jws), cuenta);
      if (!revision.ok) return Response.json({ error: revision.rechazo }, { status: estadoDeRechazo(revision.rechazo) });
      return Response.json(await acreditar(revision.compra));
    }
    if (cuerpo.tienda === "google" && esPaquete(cuerpo.producto) && typeof cuerpo.token === "string" && cuerpo.token.length < 4_000) {
      const revision = revisarGoogle(await compraGoogle(cuerpo.producto, cuerpo.token), cuerpo.producto, cuerpo.token, cuenta);
      if (!revision.ok) return Response.json({ error: revision.rechazo }, { status: estadoDeRechazo(revision.rechazo) });
      const r = await acreditar(revision.compra);
      await consumirGoogle(cuerpo.producto, cuerpo.token);
      return Response.json(r);
    }
    return Response.json({ error: "solicitud" }, { status: 400 });
  } catch (e) {
    if (e instanceof ErrorCoin) {
      if (e.estado >= 500) console.error(`coin/validar ${e.codigo}: ${e.message}`);
      return Response.json({ error: e.codigo }, { status: e.estado });
    }
    console.error("coin/validar", e);
    return Response.json({ error: "base" }, { status: 500 });
  }
}
