/**
 * La historia para Instagram de la Liguilla (1080 × 1920), con la variante D oscuro de la NFL y la
 * Champions (artefacto 72). La Liguilla no es una llave fija (se re-siembra en semis), así que va
 * por rondas de arriba abajo, como la variante A «Se reordena» del artefacto 68: cuartos, la frase
 * de la re-siembra, semis, y la final junto al campeón. Arriba (250 px) y abajo (340 px) no va nada:
 * ahí Instagram pone el perfil y «Enviar mensaje». Solo flex: lo dibuja Satori (next/og).
 */
import type { SerieResuelta } from "@jaffett23/reglas";
import type { EquipoFutbolWeb } from "../../../lib/simulador-datos";
import { SIMULADOR_MX as T, SIMULADOR_UCL as U } from "../../../lib/simulador-textos";
import { pintura } from "../nfl/Casco";
import { JerseyOg } from "../champions/HistoriaChampions";

const TINTA = "#0C0B12", MAGENTA = "#EF3093", LIMA = "#D8FF5E", LIMA_T = "#24330A";
const GRIS = "rgba(255,255,255,0.45)", CAJA = "rgba(255,255,255,0.06)", BORDE = "rgba(255,255,255,0.10)";
const TITULO = "Bricolage";

type Props = { equipos: Record<string, EquipoFutbolWeb>; series: SerieResuelta[]; orden: string[]; reorden: [number, number][]; campeon: string; temporada: string };

export function HistoriaLigaMx({ equipos, series, orden, reorden, campeon, temporada }: Props) {
  const porClave = Object.fromEntries(series.map((s) => [s.clave, s]));
  const lugar = (id: string) => orden.indexOf(id) + 1;
  const celda = (id: string, gana: boolean) => {
    const p = pintura(equipos[id]);
    return (
      <div key={id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 18, background: gana ? p.fondo : "transparent", color: gana ? p.tinta : "#fff", opacity: gana ? 1 : 0.5 }}>
        <div style={{ display: "flex", width: 26, fontSize: 21, fontWeight: 700, opacity: 0.75 }}>{lugar(id)}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 46, height: 46, borderRadius: 999, background: "#fff" }}><JerseyOg e={equipos[id]} tamano={34} /></div>
        <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 28 }}>{equipos[id]?.abrev ?? id}</div>
      </div>
    );
  };
  const serie = (clave: string, ancho: number, destacado = false) => {
    const s = porClave[clave];
    return s ? (
      <div key={clave} style={{ display: "flex", flexDirection: "column", gap: 4, width: ancho, padding: 6, borderRadius: 24, background: CAJA, border: `2px solid ${destacado ? LIMA : BORDE}` }}>
        {celda(s.alto, s.ganador === s.alto)}
        {celda(s.bajo, s.ganador === s.bajo)}
      </div>
    ) : null;
  };
  const rotulo = (t: string) => <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: GRIS, margin: "0 6px 12px" }}>{t}</div>;
  const p = pintura(equipos[campeon]);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "270px 48px 0", fontFamily: "DM Sans", fontWeight: 500, color: "#fff",
      backgroundColor: TINTA, backgroundImage: "radial-gradient(circle at 20% 30%, rgba(239,48,147,0.30), rgba(239,48,147,0) 45%), radial-gradient(circle at 85% 60%, rgba(46,200,120,0.22), rgba(46,200,120,0) 45%)" }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "0 8px", marginBottom: 34 }}>
        <div style={{ display: "flex", flexShrink: 0, fontFamily: TITULO, fontWeight: 800, fontSize: 92, letterSpacing: -3, lineHeight: 1 }}>{T.historia.titulo}</div>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: GRIS, marginBottom: 10 }}>{temporada}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "space-around", paddingBottom: 30 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {rotulo(T.liguilla.cuartos)}
          <div style={{ display: "flex", justifyContent: "space-between" }}>{[0, 1, 2, 3].map((i) => serie(`cuartos-${i}`, 234))}</div>
          <div style={{ display: "flex", justifyContent: "center", marginTop: 26, fontSize: 27, fontWeight: 700, color: MAGENTA }}>{T.liguilla.reorden(reorden[0]!, reorden[1]!)}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {rotulo(T.liguilla.semis)}
          <div style={{ display: "flex", justifyContent: "space-around" }}>{serie("semis-0", 320)}{serie("semis-1", 320)}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {rotulo(T.liguilla.final)}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 24 }}>
            {serie("final", 330, true)}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, width: 360, padding: "22px 12px", borderRadius: 30, background: p.fondo, color: p.tinta }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 112, height: 112, borderRadius: 999, background: "#fff" }}><JerseyOg e={equipos[campeon]} tamano={86} /></div>
              <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 38, textAlign: "center", lineHeight: 1.05 }}>{equipos[campeon]?.corto ?? ""}</div>
              <div style={{ display: "flex", fontSize: 24, fontWeight: 700, opacity: 0.8 }}>{U.campeon}</div>
            </div>
          </div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20, marginBottom: 370, padding: "0 8px" }}>
        <div style={{ display: "flex", justifyContent: "center", fontFamily: TITULO, fontWeight: 800, fontSize: 46, padding: "28px 38px", borderRadius: 999, background: LIMA, color: LIMA_T }}>{U.imagen.url}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px" }}>
          <div style={{ display: "flex", fontFamily: TITULO, fontWeight: 800, fontSize: 44 }}>Jaffett<span style={{ color: MAGENTA }}>23</span></div>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 500, opacity: 0.75 }}>{T.historia.arma(temporada)}</div>
        </div>
      </div>
    </div>
  );
}
