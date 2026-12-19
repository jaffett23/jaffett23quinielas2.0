/**
 * La tarjeta del enlace de un grupo al compartirlo (opengraph, 1200 × 630) · variante B «Boleto»
 * (docs/etapa-6/76, 18 dic 2026): el magenta de la casa, el nombre en grande y el código en su
 * talón. Sin personas, sin escudos. Si el grupo no existe, 404 (WhatsApp enseña solo el texto).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { codigoALaVista, siglaDeGrupo } from "@jaffett23/reglas";
import { leerGrupoEnlace } from "../../../../lib/grupo-enlace-datos";
import { GRUPO_ENLACE as T } from "../../../../lib/grupo-enlace-textos";
import { V23 } from "../../../_sitio/Piezas";

const fuentes = (async () => {
  const leer = (f: string) => readFile(join(process.cwd(), "assets/fuentes", f));
  const [titulo, fuerte, medio] = await Promise.all([leer("BricolageGrotesque_800ExtraBold.ttf"), leer("DMSans_700Bold.ttf"), leer("DMSans_500Medium.ttf")]);
  return [
    { name: "Bricolage", data: titulo, weight: 800 as const, style: "normal" as const },
    { name: "DM Sans", data: fuerte, weight: 700 as const, style: "normal" as const },
    { name: "DM Sans", data: medio, weight: 500 as const, style: "normal" as const },
  ];
})();
const MAGENTA = "#EF3093", TINTA = "#0C0B12";

export async function GET(_peticion: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const g = await leerGrupoEnlace((await params).codigo);
  if (!g) return new Response(null, { status: 404 });
  const sigla = siglaDeGrupo(g.nombre);
  const juego = g.modalidad === "ultimo_en_pie" ? T.ultimoEnPie : T.quiniela;
  const largo = g.nombre.length;
  const talla = largo <= 12 ? 120 : largo <= 20 ? 96 : largo <= 30 ? 76 : 62;

  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", background: MAGENTA, color: "#fff", fontFamily: "DM Sans", position: "relative" }}>
        <svg viewBox="39 -677 1090 691" width={620} height={393} style={{ position: "absolute", right: -90, bottom: -70, opacity: 0.14 }}>
          <path d={V23} fill="#fff" />
        </svg>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ display: "flex", width: 84, height: 84, borderRadius: 42, overflow: "hidden", alignItems: "center", justifyContent: "center", background: sigla.tono, boxShadow: "0 0 0 6px rgba(255,255,255,.9)" }}>
              {g.imagen ? <img src={g.imagen} width={84} height={84} style={{ objectFit: "cover" }} /> : <span style={{ fontFamily: "Bricolage", fontSize: 34, color: "#fff" }}>{sigla.letras}</span>}
            </div>
            <span style={{ fontSize: 32, fontWeight: 500, opacity: 0.9 }}>{T.teInvitaron}</span>
          </div>
          <svg viewBox="39 -677 1090 691" width={110} height={70}><path d={V23} fill="#fff" /></svg>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontSize: talla, lineHeight: 0.96, letterSpacing: "-0.035em", maxWidth: 1000 }}>{g.nombre}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div style={{ display: "flex", background: "#fff", color: TINTA, fontFamily: "Bricolage", fontSize: 40, letterSpacing: "0.14em", padding: "12px 20px", borderRadius: 16 }}>{codigoALaVista(g.codigo)}</div>
            <span style={{ fontSize: 30, fontWeight: 700, opacity: 0.92 }}>{`${g.liga} · ${juego} · ${T.de100(g.miembros)}`}</span>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: await fuentes, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } },
  );
}
