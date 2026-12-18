/**
 * La imagen para compartir (elegida el 14 de diciembre de 2026: dos opciones al compartir).
 *   ?e=…            la llave: las dos conferencias a los lados y el campeón al centro;
 *   ?e=…&v=equipo&t=<id>   «Mi equipo» (pieza C): dónde queda tu equipo en tu escenario.
 *   ?e=…&f=historia  la historia de Instagram, 1080 × 1920 (artefacto 72, D oscuro, 18 dic 2026).
 * Es la vista previa (opengraph) del enlace que comparte la app o la web. Sin escudos: cascos.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { equiposConConferencia, leerEscenario, marcaTexto, porcentajeTexto, resolverSimulador, type EquipoSimulador } from "@jaffett23/reglas";
import { leerSimulador } from "../../../../lib/simulador-datos";
import { SIMULADOR as T } from "../../../../lib/simulador-textos";
import { Casco, pintura } from "../Casco";
import { HISTORIA, Historia } from "../Historia";

const ANCHO = 1200, ALTO = 630;
// Las fuentes de la marca (OFL), de assets/fuentes: Bricolage para los títulos y DM Sans para lo demás.
const fuentes = (async () => {
  const leer = (f: string) => readFile(join(process.cwd(), "assets/fuentes", f));
  const [titulo, fuerte, medio] = await Promise.all([leer("BricolageGrotesque_800ExtraBold.ttf"), leer("DMSans_700Bold.ttf"), leer("DMSans_500Medium.ttf")]);
  return [
    { name: "Bricolage", data: titulo, weight: 800 as const, style: "normal" as const },
    { name: "DM Sans", data: fuerte, weight: 700 as const, style: "normal" as const },
    { name: "DM Sans", data: medio, weight: 500 as const, style: "normal" as const },
  ];
})();
const TITULO = "Bricolage";
const TINTA = "#0C0B12", MAGENTA = "#EF3093", LIMA = "#D8FF5E";

function Marca({ claro }: { claro?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", fontSize: 24, color: claro ? "#fff" : TINTA }}>
      <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 30 }}>Jaffett<span style={{ color: MAGENTA }}>23</span></div>
      <div style={{ display: "flex", opacity: 0.7 }}>{T.imagen.url}</div>
    </div>
  );
}

export async function GET(peticion: Request) {
  const q = new URL(peticion.url).searchParams;
  const datos = await leerSimulador();
  if (!datos) return new Response(null, { status: 404 });
  const equipos: Record<string, EquipoSimulador> = Object.fromEntries(datos.equipos.map((x) => [x.id, x]));
  const r = resolverSimulador(equiposConConferencia(datos.equipos), datos.simulacion, leerEscenario(q.get("e")?.slice(0, 400), datos.simulacion.pendientes));
  const cabecera = { headers: { "Cache-Control": "public, max-age=600, s-maxage=600" }, fonts: await fuentes };

  if (q.get("f") === "historia") {
    const cruces = Object.fromEntries(r.llave.cruces.map((c) => [c.clave, c]));
    return new ImageResponse(
      <Historia equipos={equipos} siembra={{ AFC: r.siembra.AFC.sembrados, NFC: r.siembra.NFC.sembrados }} cruces={cruces} campeon={r.llave.campeon} temporada={datos.temporada} />,
      { width: HISTORIA.ancho, height: HISTORIA.alto, ...cabecera },
    );
  }

  const t = q.get("t");
  if (q.get("v") === "equipo" && t && equipos[t]) {
    const eq = equipos[t]!;
    const conf = eq.division.startsWith("NFC") ? "NFC" : "AFC";
    const k = r.siembra[conf].sembrados.indexOf(t);
    return new ImageResponse(
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: 64, fontFamily: "DM Sans", fontWeight: 500, background: TINTA, color: "#fff" }}>
        <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 48 }}>
          <Casco e={eq} tamano={240} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, opacity: 0.7 }}>{T.imagen.enMiEscenario}</div>
            <div style={{ display: "flex", fontSize: 76, fontFamily: TITULO, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 }}>{eq.nombre}</div>
            <div style={{ display: "flex", fontSize: 64, fontFamily: TITULO, fontWeight: 800, color: k >= 0 ? LIMA : "#E5484D" }}>{k >= 0 ? T.imagen.entra(k + 1) : T.imagen.fuera}</div>
            <div style={{ display: "flex", fontSize: 30, opacity: 0.75, marginTop: 10 }}>{marcaTexto(r.siembra.registros[t])} · {T.imagen.hoy(porcentajeTexto(datos.simulacion.equipos[t]?.playoffs))}</div>
          </div>
        </div>
        <Marca claro />
      </div>,
      { width: ANCHO, height: ALTO, ...cabecera },
    );
  }

  const campeon = equipos[r.llave.campeon];
  const sb = r.llave.cruces.find((c) => c.clave === "sb");
  const subcampeon = sb ? equipos[sb.ganador === sb.local ? sb.visita : sb.local] : undefined;
  const pin = pintura(campeon);
  const lado = (conf: "AFC" | "NFC") => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: 300 }}>
      <div style={{ display: "flex", fontSize: 30, fontFamily: TITULO, fontWeight: 800, color: "#8E8B99", marginBottom: 4 }}>{conf}</div>
      {r.siembra[conf].sembrados.map((id, k) => (
        <div key={id} style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 700, opacity: id === r.llave.campeon || id === subcampeon?.id ? 1 : 0.78 }}>
          <div style={{ display: "flex", width: 26, color: "#8E8B99", fontWeight: 800 }}>{k + 1}</div>
          <Casco e={equipos[id]} tamano={44} />
          <div style={{ display: "flex" }}>{equipos[id]?.corto}</div>
        </div>
      ))}
    </div>
  );
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "44px 60px", fontFamily: "DM Sans", fontWeight: 500, background: "#fff", color: TINTA }}>
      <div style={{ display: "flex", fontSize: 46, fontFamily: TITULO, fontWeight: 800, letterSpacing: -1.5 }}>{T.imagen.titulo}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        {lado("AFC")}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, width: 400, padding: "28px 20px", borderRadius: 36, background: pin.fondo, color: pin.tinta }}>
          <Casco e={campeon} tamano={190} />
          <div style={{ display: "flex", fontSize: 44, fontFamily: TITULO, fontWeight: 800, lineHeight: 1.05, textAlign: "center" }}>{campeon?.nombre}</div>
          <div style={{ display: "flex", fontSize: 24, opacity: 0.8 }}>{T.imagen.campeon}{subcampeon ? ` · ${marcaTexto(r.siembra.registros[r.llave.campeon])}` : ""}</div>
        </div>
        {lado("NFC")}
      </div>
      <Marca />
    </div>,
    { width: ANCHO, height: ALTO, ...cabecera },
  );
}
