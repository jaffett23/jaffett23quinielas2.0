/**
 * El armazón del panel y su puerta. Antes de pintar nada se pregunta a la base
 * quién mira: sin sesión o sin segundo factor, a la entrada; sin el rol, el aviso
 * de «sin acceso». Es una puerta de PANTALLA: la de verdad es `admin_ok()` en
 * Postgres, que vuelve a comprobarlo en cada lectura y en cada acción.
 */
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { llamar } from "../../../lib/supabase-servidor";
import type { Campana as DatosCampana, Estado, PruebaAndroid } from "../tipos";
import { Campana } from "./Campana";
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
  // La campana (078): si la lectura falla, el panel sigue sin ella.
  // Quien pide entrar a la prueba de Android (28 dic 2026) también avisa: en la campana y en el menú.
  const [campana, android] = await Promise.all([
    llamar<DatosCampana>("admin_campana").catch(() => null),
    llamar<PruebaAndroid>("admin_prueba_android").then((d) => d.pendientes).catch(() => []),
  ]);
  return (
    <div className="panel">
      <Menu usuario={estado.usuario} incidencias={estado.incidencias ?? 0} android={android.length} />
      <main className="cuerpo"><div className="cabecera"><Campana d={campana} android={android} /></div>{children}</main>
    </div>
  );
}
