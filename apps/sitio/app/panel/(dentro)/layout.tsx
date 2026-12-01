/**
 * El armazón del panel y su puerta. Antes de pintar nada se pregunta a la base
 * quién mira: sin sesión o sin segundo factor, a la entrada; sin el rol, el aviso
 * de «sin acceso». Es una puerta de PANTALLA: la de verdad es `admin_ok()` en
 * Postgres, que vuelve a comprobarlo en cada lectura y en cada acción.
 */
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { llamar } from "../../../lib/supabase-servidor";
import type { Estado } from "../tipos";
import { Menu } from "./Menu";
import "../panel.css";

export const dynamic = "force-dynamic";

export default async function Dentro({ children }: { children: ReactNode }) {
  let estado: Estado | null = null;
  try { estado = await llamar<Estado>("admin_estado"); } catch { estado = null; }
  if (!estado?.usuario) redirect("/panel/entrar");
  if (!estado.es_admin) {
    return (
      <main className="puerta"><div className="caja">
        <h1>Sin acceso</h1>
        <p>La cuenta <b>{estado.usuario}</b> no administra Jaffett23.</p>
        <a className="boton" href="/panel/entrar?salir=1" style={{ textAlign: "center", textDecoration: "none" }}>Entrar con otra cuenta</a>
      </div></main>
    );
  }
  if (estado.aal !== "aal2") redirect("/panel/entrar");
  return (
    <div className="panel">
      <Menu usuario={estado.usuario} pendientes={estado.pendientes ?? 0} incidencias={estado.incidencias ?? 0} />
      <main className="cuerpo">{children}</main>
    </div>
  );
}
