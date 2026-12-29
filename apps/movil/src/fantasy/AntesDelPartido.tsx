/**
 * Tu jugador antes de su partido (artefacto 90 · A «El panel crece», elegido por Braulio el 22 de diciembre
 * de 2026). Va dentro del panel de abajo que ya sale al tocar a un jugador que aún no juega, debajo de su
 * nombre y sus gafetes: dos renglones más.
 *  1. Su próximo partido: el rival con su prenda, casa o visita, día y hora en tu zona, y la comparación de
 *     los dos lugares en la tabla («3.º vs 11.º») pintada por qué tan difícil es (D3: dificultadRival).
 *     En una ronda de ida y vuelta, cuál de los dos es (D9).
 *  2. Cómo viene: cuatro cifras de la edición (D5) y sus últimas 5 jornadas en barras (D4), punteada la que
 *     no jugó. Sin probabilidad del proveedor (D6: no).
 * En el mercado (D8, pedido de Braulio el 22 dic 2026: «antes de que se ponga en la plantilla, dejar presionado
 * el jugador»): FichaMercado, lo mismo debajo de la fila que se dejó presionada.
 */
import { StyleSheet, Text, View } from "react-native";
import { dificultadRival, formaReciente, temporadaJugador, type DificultadRival, type PartidoJugado } from "@jaffett23/reglas";
import type { Posicion as PosicionTabla } from "@/liga/datos";
import { textoDiaCorto, textoHora } from "@/liga/fechas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import { useJugadorEdicion, type JugadorMercado, type PartidoJornada } from "./datos";

const P = t.fantasy.antes;

export type Proximo = { partido: PartidoJornada; local: boolean; rivalAbrev: string; vuelta: "ida" | "vuelta" | null; jornada: number };

type Props = {
  j: JugadorMercado;
  proximo: Proximo | null;
  /** La tabla de la liga (liga_equipos); se cruza por abreviatura. */
  tabla: PosicionTabla[] | undefined;
  partidos: PartidoJugado[] | undefined;
};

const FONDO: Record<DificultadRival, string> = { facil: color.limaVelo, parejo: color.ambarVelo, dificil: color.rojoVelo };
const TINTA: Record<DificultadRival, string> = { facil: color.limaTinta, parejo: color.ambarTinta, dificil: color.rojoTinta };

export function AntesDelPartido({ j, proximo, tabla, partidos }: Props) {
  const fila = (abrev: string) => tabla?.find((x) => x.abrev === abrev);
  const propio = fila(j.equipo.abrev), rival = proximo ? fila(proximo.rivalAbrev) : undefined;
  const dif = propio && rival && tabla ? dificultadRival(propio.puesto, rival.puesto, tabla.length) : null;
  const forma = partidos ? formaReciente(partidos) : [];
  const temp = partidos ? temporadaJugador(partidos) : null;
  const portero = j.posicion === "POR";

  return (
    <View style={e.caja} testID="fantasy-antes">
      {proximo ? (
        <View style={e.proximo} accessible
          accessibilityLabel={[`${proximo.local ? P.vs : P.en} ${rival?.nombre ?? proximo.rivalAbrev}`, proximo.local ? P.casa : P.visita,
            proximo.vuelta ? P[proximo.vuelta] : null, `${textoDiaCorto(proximo.partido.inicia_en)} ${textoHora(proximo.partido.inicia_en)}`,
            propio && rival && dif ? `${propio.puesto}.º ${P.contra} ${rival.puesto}.º, ${P.dificultad[dif]}` : null].filter(Boolean).join(", ")}>
          <Prenda deporte="futbol" c1={rival?.c1 ?? null} c2={rival?.c2 ?? null} patron={rival?.patron ?? null} tamano={26} />
          <View style={e.proximoTexto}>
            <Text style={e.rival} numberOfLines={1}>{proximo.local ? P.vs : P.en} {rival?.nombre ?? proximo.rivalAbrev} · {proximo.local ? P.casa : P.visita}</Text>
            <Text style={e.cuando} numberOfLines={1}>
              {t.fantasy.cuadro.jornada.replace("{n}", String(proximo.jornada))}{proximo.vuelta ? ` · ${P[proximo.vuelta]}` : ""} · {textoDiaCorto(proximo.partido.inicia_en)} · {textoHora(proximo.partido.inicia_en)}
            </Text>
          </View>
          {propio && rival && dif ? (
            <View style={[e.dif, { backgroundColor: FONDO[dif] }]} testID={`fantasy-antes-${dif}`}>
              <Text style={[e.difTexto, { color: TINTA[dif] }]}>{propio.puesto}.º {P.vs} {rival.puesto}.º</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {temp && temp.jugados > 0 ? (
        <View style={e.franja}>
          <View style={e.cifras}>
            <Cifra valor={temp.porPartido.toFixed(1)} rotulo={P.ptsPartido} />
            <Cifra valor={`${temp.titular}/${temp.jugados}`} rotulo={P.titular} />
            <Cifra valor={String(portero ? temp.enCero : temp.goles)} rotulo={portero ? P.enCero : P.goles} />
            <Cifra valor={String(portero ? temp.atajadas : temp.asistencias)} rotulo={portero ? P.atajadas : P.asistencias} />
          </View>
          <Barras forma={forma} />
        </View>
      ) : null}
    </View>
  );
}

/** La misma ficha para un jugador del mercado: lee su edición al abrirse. */
export function FichaMercado({ j, temporada, proximo, tabla }: { j: JugadorMercado; temporada: number | undefined; proximo: Proximo | null; tabla: PosicionTabla[] | undefined }) {
  const partidos = useJugadorEdicion(temporada, j.id);
  return <AntesDelPartido j={j} proximo={proximo} tabla={tabla} partidos={partidos.data} />;
}

function Cifra({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <View style={e.cifra} accessible accessibilityLabel={`${valor} ${rotulo}`}>
      <Text style={e.cifraValor}>{valor}</Text>
      <Text style={e.cifraRotulo} numberOfLines={1}>{rotulo}</Text>
    </View>
  );
}

const ALTO = 30;
function Barras({ forma }: { forma: { jornada: number; puntos: number; minutos: number }[] }) {
  const max = Math.max(6, ...forma.map((f) => Math.abs(f.puntos)));
  return (
    <View style={e.barras} accessible
      accessibilityLabel={forma.map((f) => `${t.fantasy.cuadro.jornada.replace("{n}", String(f.jornada))}: ${f.minutos ? `${f.puntos} ${t.fantasy.pts}` : P.noJugo}`).join(", ")}>
      {forma.map((f) => (
        <View key={f.jornada} style={e.barra}>
          <Text style={e.barraNum}>{f.minutos ? f.puntos : "–"}</Text>
          <View style={[e.col, { height: f.minutos ? Math.max(3, (Math.abs(f.puntos) / max) * ALTO) : 12 },
            !f.minutos ? e.colNoJugo : f.puntos < 0 ? e.colNeg : f.puntos === 0 ? e.colCero : null]} />
          <Text style={e.barraJ}>{t.fantasy.cuadro.jornada.replace("{n}", String(f.jornada))}</Text>
        </View>
      ))}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { gap: 10 },
  proximo: { flexDirection: "row", alignItems: "center", gap: 10 },
  proximoTexto: { flex: 1, minWidth: 0, gap: 1 },
  rival: { fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  cuando: { fontFamily: fuente.textoFuerte, fontSize: 11.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  dif: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radio.pildora },
  difTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, fontVariant: ["tabular-nums"] },
  franja: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 16, backgroundColor: color.canchaChica },
  cifras: { flex: 1, flexDirection: "row", flexWrap: "wrap", rowGap: 6 },
  cifra: { width: "50%" },
  cifraValor: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, fontVariant: ["tabular-nums"] },
  cifraRotulo: { fontFamily: fuente.textoFuerte, fontSize: 10.5, color: color.tinta2 },
  barras: { width: 128, flexDirection: "row", alignItems: "flex-end", gap: 4 },
  barra: { flex: 1, alignItems: "center", gap: 2 },
  barraNum: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: color.tinta, fontVariant: ["tabular-nums"] },
  col: { alignSelf: "stretch", borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: color.lima },
  colCero: { backgroundColor: color.velo },
  colNeg: { backgroundColor: color.rojoVelo },
  colNoJugo: { backgroundColor: "transparent", borderWidth: 1.5, borderStyle: "dashed", borderColor: color.punteado },
  barraJ: { fontFamily: fuente.textoNegro, fontSize: 9, color: color.tinta3 },
});
