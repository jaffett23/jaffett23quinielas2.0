/**
 * La historia para Instagram (1080 × 1920): variante D oscuro del artefacto 72, elegida por
 * Braulio el 18 de diciembre de 2026 (D1–D5 tal cual, decisiones.md §10). La llave tradicional:
 * AFC por la izquierda, NFC por la derecha, el Super Bowl y el campeón al centro. Cada equipo
 * con su casco en un círculo blanco y su abreviatura; quien pasa va pintado con su color.
 * Arriba (250 px) y abajo (340 px) no va nada: ahí Instagram pone el perfil y «Enviar mensaje».
 * Solo flex: lo dibuja Satori (next/og).
 */
import type { ReactNode } from "react";
import type { Cruce, EquipoSimulador } from "@jaffett23/reglas";
import { SIMULADOR as T } from "../../../lib/simulador-textos";
import { Casco, pintura } from "./Casco";

export const HISTORIA = { ancho: 1080, alto: 1920 } as const;
const TINTA = "#0C0B12", MAGENTA = "#EF3093", LIMA = "#D8FF5E", LIMA_T = "#24330A";
const GRIS = "rgba(255,255,255,0.45)", CAJA = "rgba(255,255,255,0.06)", BORDE = "rgba(255,255,255,0.10)";
const TITULO = "Bricolage";

type Props = {
  equipos: Record<string, EquipoSimulador>;
  siembra: { AFC: string[]; NFC: string[] };
  cruces: Record<string, Cruce>;
  campeon: string;
  temporada: string;
};

export function Historia({ equipos, siembra, cruces, campeon, temporada }: Props) {
  const lugar = (id: string) => { const a = siembra.AFC.indexOf(id); return a >= 0 ? a + 1 : siembra.NFC.indexOf(id) + 1; };

  const celda = (id: string, gana: boolean, volteado: boolean) => {
    const p = pintura(equipos[id]);
    return (
      <div key={id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: "8px 0 7px", borderRadius: 20, position: "relative", background: gana ? p.fondo : "transparent", color: gana ? p.tinta : "#fff", opacity: gana ? 1 : 0.5 }}>
        <div style={{ display: "flex", position: "absolute", left: 10, top: 8, fontSize: 20, fontWeight: 700, opacity: 0.75 }}>{lugar(id) || ""}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 50, height: 50, borderRadius: 999, background: "#fff" }}>
          <Casco e={equipos[id]} tamano={38} volteado={volteado} />
        </div>
        <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 25 }}>{equipos[id]?.abrev ?? id}</div>
      </div>
    );
  };
  const partido = (c: Cruce | undefined, volteado: boolean, destacado = false) => c ? (
    <div key={c.clave} style={{ display: "flex", flexDirection: "column", gap: 5, padding: 7, borderRadius: 26, background: CAJA, border: `2px solid ${destacado ? LIMA : BORDE}` }}>
      {celda(c.local, c.ganador === c.local, volteado)}
      {celda(c.visita, c.ganador === c.visita, volteado)}
    </div>
  ) : null;
  const descansa = (id: string | undefined, volteado: boolean) => id ? (
    <div key={`d${id}`} style={{ display: "flex", flexDirection: "column", gap: 5, padding: 7, borderRadius: 26, background: "rgba(255,255,255,0.04)", border: `2px dashed ${BORDE}` }}>
      {celda(id, true, volteado)}
      <div style={{ display: "flex", justifyContent: "center", fontSize: 19, fontWeight: 700, padding: "9px 0", borderRadius: 14, background: LIMA, color: LIMA_T }}>{T.descansa}</div>
    </div>
  ) : null;
  const columna = (clave: string, titulo: string, cosas: ReactNode[], ancho: number) => (
    <div key={clave} style={{ display: "flex", flexDirection: "column", width: ancho }}>
      <div style={{ display: "flex", justifyContent: "center", height: 40, fontSize: 21, fontWeight: 700, color: GRIS }}>{titulo}</div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-around", flexGrow: 1, gap: 14 }}>{cosas}</div>
    </div>
  );
  const lado = (conf: "AFC" | "NFC") => {
    const v = conf === "NFC";
    const cols = [
      columna(`${conf}-c`, T.historia.comodin, [descansa(siembra[conf][0], v), partido(cruces[`${conf}-c1`], v), partido(cruces[`${conf}-c2`], v), partido(cruces[`${conf}-c3`], v)], 124),
      columna(`${conf}-d`, T.historia.divisional, [partido(cruces[`${conf}-d1`], v), partido(cruces[`${conf}-d2`], v)], 124),
      columna(`${conf}-f`, T.historia.final(conf), [partido(cruces[`${conf}-f`], v)], 124),
    ];
    return v ? cols.reverse() : cols;
  };
  const p = pintura(equipos[campeon]);

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "270px 40px 0", fontFamily: "DM Sans", fontWeight: 500, color: "#fff",
      backgroundColor: TINTA, backgroundImage: "radial-gradient(circle at 20% 30%, rgba(239,48,147,0.30), rgba(239,48,147,0) 45%), radial-gradient(circle at 85% 55%, rgba(92,176,255,0.24), rgba(92,176,255,0) 45%)" }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "0 16px", marginBottom: 20 }}>
        <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 92, letterSpacing: -3, lineHeight: 1 }}>{T.historia.titulo}</div>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: GRIS, marginBottom: 10 }}>{T.historia.liga(temporada)}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", height: 960 }}>
        {lado("AFC")}
        <div style={{ display: "flex", flexDirection: "column", width: 196 }}>
          <div style={{ display: "flex", justifyContent: "center", height: 40, fontSize: 22, fontWeight: 700, color: GRIS }}>{T.rondas.super_bowl}</div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1, gap: 18 }}>
            {partido(cruces.sb, false, true)}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "22px 10px", borderRadius: 30, background: p.fondo, color: p.tinta }}>
              <Casco e={equipos[campeon]} tamano={96} />
              <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 34, textAlign: "center" }}>{equipos[campeon]?.corto ?? ""}</div>
              <div style={{ display: "flex", fontSize: 22, fontWeight: 700, opacity: 0.8 }}>{T.campeon}</div>
            </div>
          </div>
        </div>
        {lado("NFC")}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: "auto", marginBottom: 370, padding: "0 16px" }}>
        <div style={{ display: "flex", justifyContent: "center", fontFamily: TITULO, fontWeight: 800, fontSize: 46, padding: "28px 38px", borderRadius: 999, background: LIMA, color: LIMA_T }}>{T.imagen.url}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px" }}>
          <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 44 }}>Jaffett<span style={{ color: MAGENTA }}>23</span></div>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 500, opacity: 0.75 }}>{T.historia.arma(temporada)}</div>
        </div>
      </div>
    </div>
  );
}
