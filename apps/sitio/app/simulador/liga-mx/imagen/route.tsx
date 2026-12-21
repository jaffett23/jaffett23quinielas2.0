/**
 * Las imágenes del simulador de la Liga MX (paso 5, 21 de diciembre de 2026):
 *   ?e=…             la vista previa (opengraph) del enlace: el campeón de tu escenario y la final;
 *   ?e=…&f=historia  la historia de Instagram, 1080 × 1920 (D oscuro, como la de la NFL).
 * Sin escudos: jerseys con sus dos colores.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { CLAVES_LIGUILLA, leerFutbol, resolverLigaMx } from "@jaffett23/reglas";
import { leerSimuladorFutbol, type EquipoFutbolWeb } from "../../../../lib/simulador-datos";
import { SIMULADOR_MX as T, SIMULADOR_UCL as U } from "../../../../lib/simulador-textos";
import { pintura } from "../../nfl/Casco";
import { HISTORIA, JerseyOg } from "../../champions/HistoriaChampions";
import { HistoriaLigaMx } from "../HistoriaLigaMx";

const fuentes = (async () => {
  const leer = (f: string) => readFile(join(process.cwd(), "assets/fuentes", f));
  const [titulo, fuerte, medio] = await Promise.all([leer("BricolageGrotesque_800ExtraBold.ttf"), leer("DMSans_700Bold.ttf"), leer("DMSans_500Medium.ttf")]);
  return [
    { name: "Bricolage", data: titulo, weight: 800 as const, style: "normal" as const },
    { name: "DM Sans", data: fuerte, weight: 700 as const, style: "normal" as const },
    { name: "DM Sans", data: medio, weight: 500 as const, style: "normal" as const },
  ];
})();
const TINTA = "#0C0B12", MAGENTA = "#EF3093";

export async function GET(peticion: Request) {
  const q = new URL(peticion.url).searchParams;
  const datos = await leerSimuladorFutbol("liga-mx");
  if (!datos) return new Response(null, { status: 404 });
  const equipos: Record<string, EquipoFutbolWeb> = Object.fromEntries(datos.equipos.map((x) => [x.id, x]));
  const sim = datos.simulacion;
  const r = resolverLigaMx(datos.equipos.map((x) => x.id), sim, leerFutbol(q.get("e")?.slice(0, 400), sim.pendientes, CLAVES_LIGUILLA));
  const cabecera = { headers: { "Cache-Control": "public, max-age=600, s-maxage=600" }, fonts: await fuentes };

  if (q.get("f") === "historia") {
    return new ImageResponse(
      <HistoriaLigaMx equipos={equipos} series={r.series} orden={r.orden} reorden={r.reorden} campeon={r.campeon} temporada={datos.temporada} />,
      { width: HISTORIA.ancho, height: HISTORIA.alto, ...cabecera },
    );
  }

  const final = r.series.find((s) => s.clave === "final");
  const sub = final ? (final.ganador === final.alto ? final.bajo : final.alto) : undefined;
  const c = equipos[r.campeon], pin = pintura(c);
  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", gap: 56, width: "100%", height: "100%", padding: "56px 64px", fontFamily: "DM Sans", fontWeight: 500, background: TINTA, color: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 360, height: 360, borderRadius: 48, background: pin.fondo }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 260, height: 260, borderRadius: 999, background: "#fff" }}><JerseyOg e={c} tamano={200} /></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 8 }}>
        <div style={{ display: "flex", fontSize: 34, opacity: 0.7 }}>{T.imagen.titulo} · {T.sello(datos.temporada)}</div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 82, letterSpacing: -2, lineHeight: 1.02 }}>{c?.nombre ?? ""}</div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 44, color: "#D8FF5E" }}>{U.imagen.campeon}</div>
        {sub ? <div style={{ display: "flex", fontSize: 30, opacity: 0.75, marginTop: 6 }}>{T.imagen.final(c?.corto ?? "", equipos[sub]?.corto ?? "")}</div> : null}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 40, fontSize: 26 }}>
          <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 800, fontSize: 34 }}>Jaffett<span style={{ color: MAGENTA }}>23</span></div>
          <div style={{ display: "flex", opacity: 0.7 }}>{U.imagen.url}</div>
        </div>
      </div>
    </div>,
    { width: 1200, height: 630, ...cabecera },
  );
}
