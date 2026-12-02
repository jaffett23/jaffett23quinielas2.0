/**
 * Un partido en la rejilla de la jornada: un equipo por renglón con su casilla
 * a la derecha. Abierto, las casillas se escriben; en juego y terminado enseñan
 * el marcador real y, al pie, lo que pusiste y lo que vale.
 */
import { calificar } from "@jaffett23/reglas";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import { Puntos } from "@/ui/Puntos";
import { useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import { CasillaCampo, CasillaFija } from "./Casilla";
import { abierto, type Partido } from "./datos";
import { EnVivo } from "./EnVivo";
import { textoHora } from "./fechas";
import { useMarcador } from "./usoMarcador";

type Props = { partido: Partido; deporte: string; max: number; porConfirmar?: boolean; guardar: (v: { partido: number; local: number; visitante: number }) => void; alAbrir: () => void };

/** Los puntos de un partido con marcador: los definitivos si ya se calificó; si no, los que llevas ahora. */
export function puntosDe(p: Partido): number | null {
  if (p.puntos != null) return p.puntos;
  if (p.mi_local == null || p.mi_visitante == null || p.goles_local == null || p.goles_visitante == null) return null;
  return calificar(p.goles_local, p.goles_visitante, p.mi_local, p.mi_visitante, p.penales).total;
}

export function CeldaPartido({ partido: p, deporte, max, porConfirmar, guardar, alAbrir }: Props) {
  const ahora = useAhora();
  const seEscribe = abierto(p, ahora);
  const m = useMarcador(p, max, guardar);
  const vivo = p.estatus === "en_curso", final = p.estatus === "final";
  const conMarcador = (vivo || final) && p.goles_local != null;
  const mio = p.mi_local != null ? `${t.liga.tu} ${p.mi_local}–${p.mi_visitante}` : t.liga.sinMarcador;
  const pts = puntosDe(p);

  const lado = (abrev: string, c1: string | null, c2: string | null, patron: string | null, casilla: React.ReactNode) => (
    <View style={e.equipo}>
      <Pressable style={e.nombre} onPress={alAbrir} accessibilityRole="button" accessibilityLabel={`${p.local_nombre} · ${p.visitante_nombre}`}>
        <Prenda deporte={deporte} c1={c1} c2={c2} patron={patron} tamano={22} />
        <Text style={e.abrev} numberOfLines={1}>{abrev}</Text>
      </Pressable>
      {casilla}
    </View>
  );
  const casilla = (esLocal: boolean) => {
    if (conMarcador) return <CasillaFija valor={esLocal ? p.goles_local : p.goles_visitante} tipo={vivo ? "vivo" : "real"} />;
    if (!seEscribe) return <CasillaFija valor={esLocal ? p.mi_local : p.mi_visitante} tipo="mia" />;
    return esLocal
      ? <CasillaCampo valor={m.local} alCambiar={m.cambiarLocal} digitos={m.digitos} etiqueta={`${p.local_nombre}`} alTerminar={() => m.campoVisitante.current?.focus()} testID={`marcador-${p.partido_id}-local`} />
      : <CasillaCampo ref={m.campoVisitante} valor={m.visitante} alCambiar={m.cambiarVisitante} digitos={m.digitos} etiqueta={`${p.visitante_nombre}`} testID={`marcador-${p.partido_id}-visitante`} />;
  };

  return (
    // Las casillas quedan fuera de lo que se toca para abrir la ficha: en la web, un toque en el campo la abría.
    <View style={e.marco} testID={`partido-${p.partido_id}`}>
      <Vidrio style={e.celda}>
        {lado(p.local, p.local_color1, p.local_color2, p.local_patron, casilla(true))}
        {lado(p.visitante, p.visitante_color1, p.visitante_color2, p.visitante_patron, casilla(false))}
        <Pressable style={e.pie} onPress={alAbrir} accessibilityRole="button" accessibilityLabel={t.liga.verFicha}>
          {vivo ? <EnVivo minuto={p.minuto} />
            : final ? <Text style={e.detalle} numberOfLines={1}>{mio}</Text>
            : <Text style={e.detalle} numberOfLines={1}>{p.estatus === "cancelado" ? t.liga.cancelado : p.estatus === "pospuesto" ? t.liga.pospuesto : porConfirmar ? t.liga.horaPorConfirmar : textoHora(p.inicia_en)}</Text>}
          {p.fuera && !vivo ? <View style={e.fuera}><Text style={e.fueraTexto}>{p.fuera === "adelantado" ? t.liga.adelantado : t.liga.aplazado}</Text></View> : null}
          {vivo ? <Text style={e.detalle} numberOfLines={1}>{mio}</Text> : final && pts != null ? <Puntos puntos={pts} /> : null}
        </Pressable>
      </Vidrio>
    </View>
  );
}

const e = StyleSheet.create({
  marco: { flex: 1, minWidth: 0 },
  celda: { padding: 9, paddingBottom: 8, gap: 5, borderRadius: 18 },
  equipo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  nombre: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1, minWidth: 0, minHeight: 30 },
  abrev: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta },
  fuera: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: "#EEF9C8" },
  fueraTexto: { fontFamily: fuente.textoNegro, fontSize: 9.5, color: color.limaTinta, textTransform: "uppercase", letterSpacing: 0.4 },
  pie: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, minHeight: 19 },
  detalle: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2, fontVariant: ["tabular-nums"] },
});
