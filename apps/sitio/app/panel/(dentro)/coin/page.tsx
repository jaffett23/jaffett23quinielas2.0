/**
 * Coin (Etapa 6, 051): el saldo de una cuenta, lo que pendiente le quedó por un reembolso, sus
 * compras en las tiendas y su libro, con el ajuste a mano. Igual que en Chispas, el libro no se
 * edita: un ajuste es un asiento nuevo, ±1,000 como mucho y nunca por debajo de cero, y queda
 * en la auditoría con su motivo. Una compra no se acredita desde aquí: eso lo hace el servidor
 * después de verificarla con la tienda.
 * Al entrar salen las cuentas que ya tienen Coin (095, pedido de Braulio del 28 dic 2026).
 */
import Link from "next/link";
import { cifra, conSigno, cuando, MOVIMIENTO_COIN, TIENDA } from "../../../../lib/panel-textos";
import { llamar } from "../../../../lib/supabase-servidor";
import { Accion } from "../../Accion";
import { ajustarCoin } from "../../acciones";
import type { CoinCuenta, CoinCuentas } from "../../tipos";
import { Resultado } from "../Resultado";

type Busqueda = { cuenta?: string; hecho?: string; error?: string };

function porque(m: CoinCuenta["movimientos"][number]): string {
  if (m.motivo === "ajuste_admin" && m.detalle) return `Ajuste de ${m.detalle}`;
  if (m.motivo === "articulo") {
    const id = m.referencia.split(":")[1];
    return `${MOVIMIENTO_COIN.articulo}${id ? ` #${id}` : ""}`;
  }
  return MOVIMIENTO_COIN[m.motivo] ?? m.motivo;
}

/** Quien tiene Coin, quien debe por un reembolso y quien ya la gastó. Tocar una abre su libro. */
function Cuentas({ l, elegida }: { l: CoinCuentas | null; elegida?: string }) {
  if (!l) return <div className="caja"><p className="vacio">La lista de cuentas no contestó. Buscar por usuario sí funciona.</p></div>;
  if (!l.filas.length) return <div className="caja"><p className="vacio">Nadie tiene Coin todavía.</p></div>;
  return (
    <div className="caja">
      <table className="lista">
        <caption className="rot-tabla">{cifra.format(l.con_saldo)} {l.con_saldo === 1 ? "cuenta" : "cuentas"} con saldo · {cifra.format(l.circulacion)} Coin en total</caption>
        <thead><tr><th scope="col">Cuenta</th><th scope="col">Compró</th><th scope="col" style={{ textAlign: "right" }}>Saldo</th></tr></thead>
        <tbody>{l.filas.map((f) => (
          <tr key={f.id} className={f.id === elegida ? "elegida" : undefined}>
            <td><Link className="fila" href={`/panel/coin?cuenta=${f.id}`} aria-current={f.id === elegida ? "true" : undefined}>{f.usuario}</Link>
              {f.deuda > 0 ? <><br /><span className="chip alerta">{cifra.format(f.deuda)} por reembolsos</span></> : null}</td>
            <td>{f.compras ? <>{cifra.format(f.comprado)}{f.de_prueba > 0 ? <span className="tenue"> · {f.de_prueba === f.comprado ? "de prueba" : `${cifra.format(f.de_prueba)} de prueba`}</span> : null}<br /><span className="tenue">{cuando(f.ultima)}</span></> : <span className="tenue">Sin compras</span>}</td>
            <td className="monto">{cifra.format(f.saldo)}</td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}

export default async function PaginaCoin({ searchParams }: { searchParams: Promise<Busqueda> }) {
  const q = await searchParams;
  const [l, c] = await Promise.all([
    llamar<CoinCuentas>("admin_coin_cuentas").catch(() => null),
    q.cuenta ? llamar<CoinCuenta | null>("admin_coin", { p_cuenta: q.cuenta }).catch(() => null) : null,
  ]);
  const volver = c ? `/panel/coin?cuenta=${c.id}` : "/panel/coin";
  return (
    <>
      <h1>Coin</h1>
      <p className="sub">La moneda de pago. Se gasta en corazones, cambios de Fantasy y piezas de Coin.</p>
      <Resultado hecho={q.hecho} error={q.error ?? (q.cuenta && !c ? "cuenta_no_encontrada" : undefined)} />
      <form className="busca" role="search"><input type="search" name="cuenta" defaultValue={c?.usuario ?? q.cuenta ?? ""} placeholder="Usuario" aria-label="Abrir el Coin de una cuenta" /><button className="boton" type="submit">Abrir su Coin</button></form>
      {c ? (
        <div className="dos">
          <Cuentas l={l} elegida={c.id} />
          <aside className="detalle" aria-label={`Coin de ${c.usuario}`}>
            <div className="caja relleno" style={{ display: "grid", gap: 10 }}>
              <h2>{c.usuario}</h2>
              <p className="marcador-grande" style={{ margin: 0 }}>{cifra.format(c.saldo)} <span className="tenue" style={{ fontSize: 14, fontWeight: 600 }}>Coin</span></p>
              <dl>
                <dt>Pendiente</dt><dd>{c.deuda > 0 ? <span className="chip alerta">{cifra.format(c.deuda)} por reembolsos</span> : "Nada"}</dd>
                <dt>Reembolsos en 90 días</dt><dd>{c.reembolsos_90}{c.reembolsos_90 >= 3 ? <> <span className="chip alerta">revisar</span></> : null}</dd>
              </dl>
            </div>
            <div className="acciones">
              <Accion titulo="Ajustar el saldo" accion={ajustarCoin} volver={volver} campos={{ cuenta: c.id }} confirmar="Asentar el ajuste" peligro
                nota="Es un asiento nuevo en su libro de Coin: nada se edita ni se borra. Hasta 1,000 por asiento; un descuento no puede dejarlo por debajo de cero. No toca lo pendiente por reembolsos. Nadie recibe aviso.">
                <div className="renglon">
                  <label><span>Movimiento</span><select name="sentido" defaultValue="abonar"><option value="abonar">Abonar</option><option value="descontar">Descontar</option></select></label>
                  <label><span>Coin (1 a 1,000)</span><input type="text" inputMode="numeric" name="monto" pattern="[0-9]{1,4}" maxLength={4} required /></label>
                </div>
              </Accion>
            </div>
            <div className="caja">
              {c.compras.length === 0 ? <p className="vacio">No ha comprado Coin.</p> : (
                <table className="lista">
                  <caption className="rot-tabla">Compras en las tiendas</caption>
                  <thead><tr><th scope="col">Compra</th><th scope="col">Estado</th><th scope="col" style={{ textAlign: "right" }}>Coin</th></tr></thead>
                  <tbody>{c.compras.map((p) => (
                    <tr key={p.id}>
                      <td>{TIENDA[p.tienda] ?? p.tienda} · {p.producto}<br /><span className="tenue">{cuando(p.comprada_en)}{p.entorno === "pruebas" ? " · de prueba" : ""}</span></td>
                      <td>{p.estado === "reembolsada" ? <span className="chip alerta">Reembolsada {cuando(p.reembolsada_en)}</span> : "Acreditada"}</td>
                      <td className="monto mas">+{cifra.format(p.coin)}</td>
                    </tr>))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="caja">
              {c.movimientos.length === 0 ? <p className="vacio">Su libro de Coin está vacío.</p> : (
                <table className="lista">
                  <thead><tr><th scope="col">Movimiento</th><th scope="col" style={{ textAlign: "right" }}>Coin</th></tr></thead>
                  <tbody>{c.movimientos.map((m) => (
                    <tr key={m.id}>
                      <td>{porque(m)}<br /><span className="tenue">{cuando(m.fecha)}</span></td>
                      <td className={m.monto > 0 ? "monto mas" : "monto menos"}>{conSigno(m.monto)}</td>
                    </tr>))}
                  </tbody>
                </table>
              )}
            </div>
          </aside>
        </div>
      ) : <Cuentas l={l} />}
    </>
  );
}
