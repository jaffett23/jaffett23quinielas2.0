/**
 * POST /api/minijuego · la app dice que ganó y pide las Chispas del día (093).
 *
 *   Authorization: Bearer <token de sesión de Supabase>
 *   { "partida": "<id que dio minijuego_empezar>", "toques": [[paso, x, y], …] }
 *
 * No se le cree al teléfono: la partida se vuelve a jugar aquí con la semilla que puso la base. Repetir
 * la llamada contesta lo mismo y no paga dos veces, así que la app puede reintentar sin miedo.
 *
 * 200 { estado, chispas } · 400 cuerpo inválido · 401 sin sesión · 404 esa partida no es de esa cuenta ·
 * 500 falló la base (reintentar) · 503 falta configuración.
 */
import { cuentaDeToken, ErrorCoin, rpcSecreta } from "../../../lib/coin-servidor";
import { leerToques, revisarVictoria, type PartidaBase } from "../../../lib/minijuego-victoria";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const cuenta = await cuentaDeToken(req.headers.get("authorization"));
  if (!cuenta) return Response.json({ error: "no_autorizado" }, { status: 401 });
  let cuerpo: { partida?: unknown; toques?: unknown } | null;
  try { cuerpo = await req.json(); } catch { cuerpo = null; }
  const toques = leerToques(cuerpo?.toques), partida = cuerpo?.partida;
  if (!toques || typeof partida !== "string" || !UUID.test(partida)) return Response.json({ error: "solicitud" }, { status: 400 });
  try {
    const p = await rpcSecreta<PartidaBase | null>("minijuego_partida", { p_partida: partida, p_usuario: cuenta });
    if (!p) return Response.json({ error: "partida" }, { status: 404 });
    const v = revisarVictoria(p, toques);
    if (v.resultado === "no_coincide") console.warn(`minijuego ${partida}: no coincide (motor ${p.motor}, ${toques.length} toques)`);
    return Response.json(await rpcSecreta("minijuego_resolver", { p_partida: partida, p_usuario: cuenta, p_resultado: v.resultado, p_pasos: v.pasos }));
  } catch (e) {
    console.error("minijuego", e);
    return Response.json({ error: "base" }, { status: e instanceof ErrorCoin ? e.estado : 500 });
  }
}
