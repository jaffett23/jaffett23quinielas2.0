"use client";
/**
 * La entrada del panel, en dos pasos: la misma cuenta de la app (correo y
 * contraseña) y el código de seis dígitos de una app de autenticación. La
 * primera vez se enseña el QR para darla de alta. Sin el segundo paso la base
 * no contesta ninguna función del panel, se llegue por donde se llegue.
 */
import { useEffect, useState } from "react";
import { supabaseNavegador } from "../../../lib/supabase-navegador";
import "../panel.css";

type Paso = "cargando" | "cuenta" | "alta" | "codigo";

export default function Entrar() {
  const [base] = useState(supabaseNavegador);
  const [paso, setPaso] = useState<Paso>("cargando");
  const [correo, setCorreo] = useState(""), [clave, setClave] = useState(""), [codigo, setCodigo] = useState("");
  const [factor, setFactor] = useState<string | null>(null);
  const [qr, setQr] = useState<{ imagen: string; secreto: string } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Con sesión abierta, decide qué falta: nada (adentro), el código, o dar de alta la app.
  const seguir = async () => {
    const { data: nivel } = await base.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel?.currentLevel === "aal2") { window.location.assign("/panel"); return; }
    const { data: factores } = await base.auth.mfa.listFactors();
    const listo = factores?.totp.find((f) => f.status === "verified");
    if (listo) { setFactor(listo.id); setPaso("codigo"); return; }
    // Un alta que quedó a medias estorba a la nueva: se quita.
    for (const f of factores?.all.filter((x) => x.factor_type === "totp" && x.status !== "verified") ?? []) await base.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await base.auth.mfa.enroll({ factorType: "totp", friendlyName: "Panel de Jaffett23" });
    if (error || !data) { setAviso("No se pudo preparar el segundo paso. Inténtalo de nuevo."); setPaso("cuenta"); return; }
    setFactor(data.id); setQr({ imagen: data.totp.qr_code, secreto: data.totp.secret }); setPaso("alta");
  };

  useEffect(() => {
    void (async () => {
      if (new URLSearchParams(window.location.search).has("salir")) { await base.auth.signOut(); window.history.replaceState(null, "", "/panel/entrar"); setPaso("cuenta"); return; }
      const { data } = await base.auth.getSession();
      if (data.session) await seguir(); else setPaso("cuenta");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entrar = async (ev: React.FormEvent) => {
    ev.preventDefault(); setAviso(null); setOcupado(true);
    const { error } = await base.auth.signInWithPassword({ email: correo.trim(), password: clave });
    setOcupado(false);
    if (error) { setAviso("Correo o contraseña incorrectos."); return; }
    setClave(""); await seguir();
  };
  const verificar = async (ev: React.FormEvent) => {
    ev.preventDefault(); if (!factor) return; setAviso(null); setOcupado(true);
    const { error } = await base.auth.mfa.challengeAndVerify({ factorId: factor, code: codigo.trim() });
    setOcupado(false);
    if (error) { setAviso("El código no coincide o ya venció. Escribe el que sale ahora."); setCodigo(""); return; }
    window.location.assign("/panel");
  };

  return (
    <main className="puerta panel" style={{ display: "grid", gridTemplateColumns: "1fr" }}>
      <div className="caja">
        <h1>Panel de Jaffett23</h1>
        {paso === "cargando" ? <p>Un momento…</p> : null}
        {paso === "cuenta" ? (
          <form onSubmit={entrar} style={{ display: "grid", gap: 12 }}>
            <p className="tenue" style={{ margin: 0 }}>Entra con tu cuenta de la app. Solo pasan las cuentas que administran.</p>
            <label><span>Correo</span><input type="email" autoComplete="username" required value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>
            <label><span>Contraseña</span><input type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} /></label>
            <button className="boton" type="submit" disabled={ocupado}>{ocupado ? "Entrando…" : "Continuar"}</button>
          </form>
        ) : null}
        {paso === "alta" && qr ? (
          <form onSubmit={verificar} style={{ display: "grid", gap: 12 }}>
            <p style={{ margin: 0 }}><b>Da de alta tu app de autenticación.</b> Escanea el código con Google Authenticator, 1Password, Authy o la que uses, y escribe los seis dígitos que te dé.</p>
            <div className="qr"><img src={qr.imagen} alt="Código QR para tu app de autenticación" /></div>
            <p className="tenue" style={{ margin: 0 }}>¿No puedes escanear? Escribe esta clave en la app: <span className="secreto">{qr.secreto}</span></p>
            <label><span>Código de seis dígitos</span><input className="codigo" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} /></label>
            <button className="boton" type="submit" disabled={ocupado || codigo.length !== 6}>{ocupado ? "Comprobando…" : "Dar de alta y entrar"}</button>
          </form>
        ) : null}
        {paso === "codigo" ? (
          <form onSubmit={verificar} style={{ display: "grid", gap: 12 }}>
            <p style={{ margin: 0 }}>Escribe el código de tu app de autenticación.</p>
            <label><span>Código de seis dígitos</span><input className="codigo" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} /></label>
            <button className="boton" type="submit" disabled={ocupado || codigo.length !== 6}>{ocupado ? "Comprobando…" : "Entrar"}</button>
            <a className="tenue" href="/panel/entrar?salir=1">Entrar con otra cuenta</a>
          </form>
        ) : null}
        {aviso ? <p className="aviso mal" role="alert" style={{ margin: 0 }}>{aviso}</p> : null}
      </div>
    </main>
  );
}
