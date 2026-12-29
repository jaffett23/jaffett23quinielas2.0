"use client";
/**
 * jaffett23.com/borrar-cuenta · pedir que se borre la cuenta sin abrir la app (lo exige Google
 * Play; decidido el 2 de diciembre de 2026). Tres pasos: tu correo, el código que te llega y
 * la confirmación. Hace lo mismo que Yo › Ajustes › «Borrar mi cuenta»: la desactiva al momento
 * y la borra a los 14 días (`solicitar_borrado`, 022); entrar de nuevo antes la recupera.
 * No crea cuentas: un correo sin cuenta recibe el mismo mensaje, para no revelar quién juega.
 */
import { useState } from "react";
import { supabaseNavegador } from "../../lib/supabase-navegador";

type Paso = "correo" | "codigo" | "confirmar" | "hecho";

const T = {
  es: {
    titulo: "Borrar mi cuenta de Jaffett23", entrada: "También puedes hacerlo desde la app, en Yo › Ajustes › «Borrar mi cuenta».",
    correo: "Tu correo", enviar: "Enviarme un código", codigoAyuda: "Si ese correo tiene una cuenta, te llegó un código de 6 dígitos.", codigo: "Código", seguir: "Seguir",
    confirmarTitulo: "¿Borrar la cuenta?", confirmar: "La cuenta se desactiva ahora y se borra por completo en 14 días, con tus puntos, Chispas, grupos y amigos. Si compraste Coin, lo pierdes sin reembolso, con lo que hayas comprado con él. Si entras antes, se recupera.", borrar: "Sí, borrar mi cuenta",
    hecho: "Listo. Tu cuenta se borrará por completo el", error: "No se pudo. Revisa el código o inténtalo más tarde.", ayuda: "¿Problemas? Escríbenos a ayuda@jaffett23.com.",
  },
  en: {
    titulo: "Delete my Jaffett23 account", entrada: "You can also do it in the app, under Me › Settings › «Delete my account».",
    correo: "Your email", enviar: "Send me a code", codigoAyuda: "If that email has an account, you received a 6-digit code.", codigo: "Code", seguir: "Continue",
    confirmarTitulo: "Delete the account?", confirmar: "The account is deactivated now and completely deleted in 14 days, with your points, Chispas, groups and friends. If you bought Coin, you lose it without a refund, along with what you bought with it. If you sign in before then, it is restored.", borrar: "Yes, delete my account",
    hecho: "Done. Your account will be completely deleted on", error: "That didn't work. Check the code or try again later.", ayuda: "Trouble? Write to ayuda@jaffett23.com.",
  },
} as const;

const MAGENTA = "#EF3093", TINTA = "#0C0B12", TINTA2 = "#5F5C6B";
const campo = { width: "100%", padding: "12px 14px", fontSize: 16, borderRadius: 12, border: "1px solid rgba(20,10,40,.18)", boxSizing: "border-box" as const };
const boton = (peligro = false) => ({ padding: "12px 18px", fontSize: 15, fontWeight: 700, borderRadius: 999, border: 0, background: peligro ? "#E5484D" : MAGENTA, color: "#fff", cursor: "pointer" });

export default function BorrarCuenta() {
  const [base] = useState(supabaseNavegador);
  const [en] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("lang") === "en");
  const t = T[en ? "en" : "es"];
  const [paso, setPaso] = useState<Paso>("correo");
  const [correo, setCorreo] = useState(""), [codigo, setCodigo] = useState("");
  const [fecha, setFecha] = useState<string | null>(null);
  const [error, setError] = useState(false), [ocupado, setOcupado] = useState(false);

  const hacer = (f: () => Promise<void>) => async (ev?: { preventDefault(): void }) => {
    ev?.preventDefault(); setError(false); setOcupado(true);
    try { await f(); } catch { setError(true); } finally { setOcupado(false); }
  };
  const enviar = hacer(async () => {
    // Sin crear cuentas; si no existe, el mismo paso siguiente: no se revela quién juega.
    await base.auth.signInWithOtp({ email: correo.trim(), options: { shouldCreateUser: false } });
    setPaso("codigo");
  });
  const verificar = hacer(async () => {
    const { error: e } = await base.auth.verifyOtp({ email: correo.trim(), token: codigo.trim(), type: "email" });
    if (e) throw e;
    setPaso("confirmar");
  });
  const borrar = hacer(async () => {
    const { data, error: e } = await base.rpc("solicitar_borrado");
    if (e) throw e;
    setFecha(typeof data === "string" ? new Date(data).toLocaleDateString(en ? "en-US" : "es-MX", { day: "numeric", month: "long", year: "numeric" }) : null);
    await base.auth.signOut();
    setPaso("hecho");
  });

  return (
    <main style={{ maxWidth: 460, margin: "0 auto", padding: "48px 16px 80px", color: TINTA, fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", lineHeight: 1.5 }}>
      <p style={{ margin: "0 0 6px", color: MAGENTA, fontWeight: 800 }}>Jaffett23</p>
      <h1 style={{ fontSize: 28, lineHeight: 1.15, margin: "0 0 8px" }}>{t.titulo}</h1>
      <p style={{ color: TINTA2, margin: "0 0 22px" }}>{t.entrada}</p>
      {paso === "correo" ? (
        <form onSubmit={enviar} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 6, fontWeight: 600 }}>{t.correo}<input type="email" required autoComplete="email" value={correo} onChange={(x) => setCorreo(x.target.value)} style={campo} /></label>
          <button type="submit" disabled={ocupado} style={boton()}>{t.enviar}</button>
        </form>
      ) : paso === "codigo" ? (
        <form onSubmit={verificar} style={{ display: "grid", gap: 12 }}>
          <p style={{ margin: 0, color: TINTA2 }}>{t.codigoAyuda}</p>
          <label style={{ display: "grid", gap: 6, fontWeight: 600 }}>{t.codigo}<input inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={8} value={codigo} onChange={(x) => setCodigo(x.target.value.replace(/\D/g, ""))} style={{ ...campo, letterSpacing: ".3em", textAlign: "center" }} /></label>
          <button type="submit" disabled={ocupado} style={boton()}>{t.seguir}</button>
        </form>
      ) : paso === "confirmar" ? (
        <div style={{ display: "grid", gap: 12 }}>
          <h2 style={{ fontSize: 20, margin: 0 }}>{t.confirmarTitulo}</h2>
          <p style={{ margin: 0, color: TINTA2 }}>{t.confirmar}</p>
          <button type="button" disabled={ocupado} onClick={() => void borrar()} style={boton(true)}>{t.borrar}</button>
        </div>
      ) : (
        <p style={{ fontWeight: 600 }}>{t.hecho} {fecha ?? "—"}.</p>
      )}
      {error ? <p role="alert" style={{ color: "#B42318", fontWeight: 600 }}>{t.error}</p> : null}
      <p style={{ marginTop: 28, fontSize: 13, color: TINTA2 }}>{t.ayuda}</p>
    </main>
  );
}
