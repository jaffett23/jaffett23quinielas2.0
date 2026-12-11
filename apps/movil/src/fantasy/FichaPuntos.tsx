/**
 * La ficha de puntos de un jugador (artefacto 56, elegido por Braulio el 11 dic 2026:
 * «el formato de la A pero en ficha sobre la cancha como B»).
 * Se abre pegada al jugador que tocaste: arriba si está en la mitad de abajo, abajo si está
 * arriba, con el pico apuntándole. Dentro, el recibo: un renglón por lo que sumó o restó y el
 * doble del capitán al final. Lo que aún puede caer va punteado y no cuenta; la portería en
 * cero perdida va tachada. Sale de reciboJugador (packages/reglas), gemela de la base.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import type { FilaRecibo } from "@jaffett23/reglas";
import { EnVivo } from "@/liga/EnVivo";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import type { JugadorMercado } from "./datos";

/** Íconos del recibo: los mismos del artefacto 56. No son texto: no se traducen. */
const ICONO: Record<string, string> = {
  minutos: "⏱", minutos60: "⏱", gol: "⚽", asistencia: "👟", porteria_cero: "🛡", atajadas: "✋",
  penal_atajado: "🧤", recibidos: "🥅", penal_fallado: "✖", amarilla: "🟨", roja: "🟥", autogol: "↩",
};

const signo = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export type Marcador = { local: string; visitante: string; gl: number; gv: number; vivo: boolean; minuto: string | null };

type Props = {
  j: JugadorMercado; filas: FilaRecibo[]; total: number; capitan: boolean; marcador: Marcador | null; alCerrar: () => void;
};

export function FichaPuntos({ j, filas, total, capitan, marcador, alCerrar }: Props) {
  const r = t.fantasy.recibo;
  const pendiente = filas.some((f) => f.estado === "va");

  const que = (f: FilaRecibo) => {
    if (f.estado === "va" && f.concepto === "minutos60") return r.llegar60;
    return r.concepto[f.concepto] ?? f.concepto;
  };
  const detalle = (f: FilaRecibo) => {
    if (f.estado === "va") return f.concepto === "minutos60" ? null : r.siLlega;
    switch (f.concepto) {
      case "minutos": case "minutos60": return `${f.veces}'`;
      case "atajadas": return `${f.veces} · ${r.cadaTres}`;
      case "recibidos": return `${f.veces} · ${r.restaDos}`;
      case "capitan": return r.doble;
      default: return f.veces > 1 ? `×${f.veces}` : null;
    }
  };
  const voz = (f: FilaRecibo) => [que(f), detalle(f), f.estado === "perdido" ? "0" : signo(f.valor)].filter(Boolean).join(", ");

  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
      <Pressable onPress={alCerrar} accessibilityRole="button" accessibilityHint={r.cerrar} testID="fantasy-ficha">
        <View style={e.cabeza}>
          <View style={e.prenda}>
            <Prenda deporte="futbol" c1={j.equipo.c1} c2={j.equipo.c2} patron={j.equipo.patron} tamano={32} />
            {capitan ? <View style={e.gafete}><Text style={e.gafeteTexto}>{t.fantasy.letraCapitan}</Text></View> : null}
          </View>
          <View style={e.quien}>
            <Text style={e.nombre} numberOfLines={1}>{j.nombre}</Text>
            <Text style={e.sub} numberOfLines={1}>{t.fantasy.pos[j.posicion]} · {j.equipo.abrev}</Text>
            {marcador ? (
              <View style={e.marcador}>
                <Text style={e.marcadorTexto}>{marcador.local} {marcador.gl}–{marcador.gv} {marcador.visitante}</Text>
                {marcador.vivo ? <EnVivo minuto={marcador.minuto} /> : <Text style={e.sub}>· {r.final}</Text>}
              </View>
            ) : null}
          </View>
          <View style={e.totalCaja} accessible accessibilityLabel={`${total} ${t.fantasy.pts}`}>
            <Text style={e.total} testID="fantasy-ficha-total">{total}</Text>
            <Text style={e.pts}>{t.fantasy.pts}</Text>
          </View>
        </View>

        {filas.length ? (
          <View style={e.recibo}>
            {filas.map((f, i) => {
              const capi = f.concepto === "capitan";
              const d = detalle(f);
              return (
                <View key={`${f.concepto}-${f.estado}-${i}`} style={e.renglon} accessible accessibilityLabel={voz(f)}>
                  <View style={[e.ico, capi && e.icoCapi]}>
                    {capi ? <Text style={e.icoCapiTexto}>{t.fantasy.letraCapitan}</Text> : <Text style={e.icoTexto}>{ICONO[f.concepto]}</Text>}
                  </View>
                  <Text style={[e.que, f.estado === "va" && e.queVa, f.estado === "perdido" && e.tachado]} numberOfLines={1}>
                    {que(f)}{d ? <Text style={e.detalle}>  {d}</Text> : null}
                  </Text>
                  {f.estado === "va" ? (
                    <View style={e.valorVa}><Text style={e.valorVaTexto}>{signo(f.valor)}</Text></View>
                  ) : (
                    <Text style={[e.valor, f.valor > 0 && e.mas, f.valor < 0 && e.menos, f.estado === "perdido" && e.cero]}>
                      {f.estado === "perdido" ? "0" : signo(f.valor)}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={e.sinCifras}>{r.sinCifras}</Text>
        )}
        {pendiente ? <Text style={e.pie}>{r.punteado}</Text> : null}
      </Pressable>
    </Animated.View>
  );
}

const e = StyleSheet.create({
  cabeza: { flexDirection: "row", alignItems: "center", gap: 10 },
  prenda: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  gafete: { position: "absolute", top: -4, right: -6, width: 17, height: 17, borderRadius: 9, backgroundColor: color.magenta, borderWidth: 1.5, borderColor: color.fondo, alignItems: "center", justifyContent: "center" },
  gafeteTexto: { fontFamily: fuente.textoNegro, fontSize: 9, color: color.fondo },
  quien: { flex: 1, minWidth: 0, gap: 1 },
  nombre: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.tinta },
  sub: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  marcador: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  marcadorTexto: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta, fontVariant: ["tabular-nums"] },
  totalCaja: { alignItems: "flex-end" },
  total: { fontFamily: fuente.titulo, fontSize: 32, lineHeight: 34, color: color.tinta, letterSpacing: -1, fontVariant: ["tabular-nums"] },
  pts: { fontFamily: fuente.textoFuerte, fontSize: 10.5, color: color.tinta3, marginTop: -2 },
  recibo: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: color.linea, gap: 6 },
  renglon: { flexDirection: "row", alignItems: "center", gap: 9 },
  ico: { width: 26, height: 26, borderRadius: 9, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  icoTexto: { fontSize: 13 },
  icoCapi: { backgroundColor: color.magenta },
  icoCapiTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.fondo },
  que: { flex: 1, minWidth: 0, fontFamily: fuente.textoFuerte, fontSize: 13.5, color: color.tinta },
  queVa: { color: color.tinta2 },
  tachado: { color: color.tinta3, textDecorationLine: "line-through" },
  detalle: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta3, textDecorationLine: "none" },
  valor: { minWidth: 30, textAlign: "right", fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta, fontVariant: ["tabular-nums"] },
  mas: { color: color.verde },
  menos: { color: color.rojoTinta },
  cero: { color: color.tinta3 },
  valorVa: { borderWidth: 1.5, borderStyle: "dashed", borderColor: color.linea, borderRadius: radio.pildora, paddingHorizontal: 7, paddingVertical: 1 },
  valorVaTexto: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta3, fontVariant: ["tabular-nums"] },
  sinCifras: { marginTop: 10, fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2 },
  pie: { marginTop: 8, fontFamily: fuente.texto, fontSize: 11, color: color.tinta3 },
});
