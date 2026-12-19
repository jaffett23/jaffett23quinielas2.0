/**
 * La historia para Instagram de la Champions (1080 × 1920), con la misma variante D oscuro que la
 * de la NFL (artefacto 72, elegida el 18 de diciembre de 2026): la llave tradicional con la mitad
 * de arriba por la izquierda, la de abajo por la derecha y la final con el campeón al centro.
 * Cada equipo con su jersey en un círculo blanco, su lugar en la fase de liga y su abreviatura;
 * quien pasa va pintado con su color. Arriba (250 px) y abajo (340 px) no va nada: ahí
 * Instagram pone el perfil y «Enviar mensaje». Solo flex: lo dibuja Satori (next/og).
 */
import type { ReactNode } from "react";
import type { SerieResuelta } from "@jaffett23/reglas";
import type { EquipoFutbolWeb } from "../../../lib/simulador-datos";
import { SIMULADOR_UCL as T } from "../../../lib/simulador-textos";
import { pintura } from "../nfl/Casco";

export const HISTORIA = { ancho: 1080, alto: 1920 } as const;
const TINTA = "#0C0B12", MAGENTA = "#EF3093", LIMA = "#D8FF5E", LIMA_T = "#24330A";
const GRIS = "rgba(255,255,255,0.45)", CAJA = "rgba(255,255,255,0.06)", BORDE = "rgba(255,255,255,0.10)";
const TITULO = "Bricolage";
const JERSEY = "M11 4L3.5 8l2.7 6.3 3.3-1.3V28h13V13l3.3 1.3L28.5 8 21 4c-.9 2.1-2.7 3.1-5 3.1S11.9 6.1 11 4z";
const MANGAS = "M3.5 8l2.7 6.3 3.3-1.3V8.2L11 4zM28.5 8l-2.7 6.3-3.3-1.3V8.2L21 4z";

function patron(tipo: string | null | undefined, c2: string) {
  switch (tipo) {
    case "rayas": return <path d="M9.5 0v32M16 0v32M22.5 0v32" stroke={c2} strokeWidth={3.4} />;
    case "aros": return <path d="M0 12h32M0 18.5h32M0 25h32" stroke={c2} strokeWidth={3.2} />;
    case "banda": return <path d="M3 30L29 4" stroke={c2} strokeWidth={6.5} />;
    case "mitades": return <rect x={16} width={16} height={32} fill={c2} />;
    case "chevron": return <path d="M3 7.5l13 12 13-12" stroke={c2} strokeWidth={5} fill="none" />;
    default: return <path d={MANGAS} fill={c2} />;
  }
}

/** El jersey para Satori: sin hooks, con un recorte de nombre fijo (cada SVG se dibuja aparte). */
export function JerseyOg({ e, tamano }: { e: EquipoFutbolWeb | undefined; tamano: number }) {
  const uno = e?.c1 ?? "#B9B3C2", dos = e?.c2 ?? "#FFFFFF";
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 32 32">
      <defs><clipPath id="j"><path d={JERSEY} /></clipPath></defs>
      <g clipPath="url(#j)"><rect width={32} height={32} fill={uno} />{patron(e?.patron, dos)}</g>
      <path d={JERSEY} fill="none" stroke="rgba(10,0,20,0.22)" strokeWidth={1} />
    </svg>
  );
}

type Props = { equipos: Record<string, EquipoFutbolWeb>; series: SerieResuelta[]; orden: string[]; campeon: string; temporada: string };

export function HistoriaChampions({ equipos, series, orden, campeon, temporada }: Props) {
  const porClave = Object.fromEntries(series.map((s) => [s.clave, s]));
  const lugar = (id: string) => orden.indexOf(id) + 1;

  const celda = (id: string, gana: boolean) => {
    const p = pintura(equipos[id]);
    return (
      <div key={id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "7px 0 6px", borderRadius: 20, position: "relative", background: gana ? p.fondo : "transparent", color: gana ? p.tinta : "#fff", opacity: gana ? 1 : 0.5 }}>
        <div style={{ display: "flex", position: "absolute", left: 10, top: 7, fontSize: 19, fontWeight: 700, opacity: 0.75 }}>{lugar(id) || ""}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 48, height: 48, borderRadius: 999, background: "#fff" }}>
          <JerseyOg e={equipos[id]} tamano={36} />
        </div>
        <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 24 }}>{equipos[id]?.abrev ?? id}</div>
      </div>
    );
  };
  const serie = (clave: string, destacado = false) => {
    const s = porClave[clave];
    return s ? (
      <div key={clave} style={{ display: "flex", flexDirection: "column", gap: 4, padding: 6, borderRadius: 26, background: CAJA, border: `2px solid ${destacado ? LIMA : BORDE}` }}>
        {celda(s.alto, s.ganador === s.alto)}
        {celda(s.bajo, s.ganador === s.bajo)}
      </div>
    ) : null;
  };
  const columna = (clave: string, titulo: string, cosas: ReactNode[]) => (
    <div key={clave} style={{ display: "flex", flexDirection: "column", width: 124 }}>
      <div style={{ display: "flex", justifyContent: "center", height: 40, fontSize: 21, fontWeight: 700, color: GRIS }}>{titulo}</div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-around", flexGrow: 1, gap: 12 }}>{cosas}</div>
    </div>
  );
  const R = T.rondas;
  const mitad = (abajo: boolean) => {
    const o = abajo ? [4, 5, 6, 7] : [0, 1, 2, 3], c = abajo ? [2, 3] : [0, 1];
    const cols = [
      columna(`o${+abajo}`, R.octavos, o.map((i) => serie(`octavos-${i}`))),
      columna(`c${+abajo}`, R.cuartos, c.map((i) => serie(`cuartos-${i}`))),
      columna(`s${+abajo}`, R.semis, [serie(`semis-${+abajo}`)]),
    ];
    return abajo ? cols.reverse() : cols;
  };
  const p = pintura(equipos[campeon]);

  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "270px 40px 0", fontFamily: "DM Sans", fontWeight: 500, color: "#fff",
      backgroundColor: TINTA, backgroundImage: "radial-gradient(circle at 20% 30%, rgba(239,48,147,0.30), rgba(239,48,147,0) 45%), radial-gradient(circle at 85% 55%, rgba(92,176,255,0.24), rgba(92,176,255,0) 45%)" }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "0 16px", marginBottom: 20 }}>
        <div style={{ display: "flex", flexShrink: 0, fontFamily: TITULO, fontWeight: 800, fontSize: 92, letterSpacing: -3, lineHeight: 1 }}>{T.historia.titulo}</div>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: GRIS, marginBottom: 10 }}>{T.historia.liga(temporada)}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", height: 960 }}>
        {mitad(false)}
        <div style={{ display: "flex", flexDirection: "column", width: 196 }}>
          <div style={{ display: "flex", justifyContent: "center", height: 40, fontSize: 22, fontWeight: 700, color: GRIS }}>{R.final}</div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1, gap: 18 }}>
            {serie("final", true)}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "22px 10px", borderRadius: 30, background: p.fondo, color: p.tinta }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 112, height: 112, borderRadius: 999, background: "#fff" }}>
                <JerseyOg e={equipos[campeon]} tamano={86} />
              </div>
              <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 32, textAlign: "center", lineHeight: 1.05 }}>{equipos[campeon]?.corto ?? ""}</div>
              <div style={{ display: "flex", fontSize: 22, fontWeight: 700, opacity: 0.8 }}>{T.campeon}</div>
            </div>
          </div>
        </div>
        {mitad(true)}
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
