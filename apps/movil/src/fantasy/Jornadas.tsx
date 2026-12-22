/**
 * Tus jornadas pasadas sobre la cancha (artefacto 88 · A «La cancha recuerda», elegido por Braulio el
 * 22 de diciembre de 2026). Arriba de la cancha, una fila de jornadas: las cerradas con sus puntos en
 * lima y al final la de hoy, con su punto magenta. Al elegir una pasada, la cancha enseña el once que
 * contó; debajo de la fila, los cuatro retos de esa jornada (logrados en lima, perdidos tachados) y lo
 * que subió el presupuesto. Una jornada ajustada a mano no sale (D7: la base la esconde, 086).
 */
import { StyleSheet, Text, View } from "react-native";
import { BarraJornadas } from "@/liga/BarraJornadas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import type { JornadaPasada } from "./datos";

/** La de hoy no lleva id: es «ninguna pasada». */
const HOY = 0;

type PropsChips = {
  pasadas: JornadaPasada[];
  /** La jornada de hoy (abierta o en juego): siempre al final. */
  hoy: { nombre: string } | null;
  /** null: la de hoy. */
  elegida: number | null;
  alElegir: (id: number | null) => void;
};

/** El menú de todos (liga/BarraJornadas), con la de hoy al final. */
export function ChipsJornadas({ pasadas, hoy, elegida, alElegir }: PropsChips) {
  const jornadas = [...pasadas, ...(hoy ? [{ id: HOY, nombre: hoy.nombre }] : [])];
  const marcas = new Map(pasadas.map((p) => [p.id, { texto: String(p.puntos), dicho: `${p.puntos} ${t.fantasy.pts}` }]));
  return <BarraJornadas testID="fantasy-jornadas" jornadas={jornadas} marcas={marcas} activa={hoy ? HOY : null}
    valor={elegida ?? (hoy ? HOY : null)} alCambiar={(id) => alElegir(id === HOY ? null : id)} />;
}

type Clave = "seis_titulares" | "mas_de_25" | "muro_o_goleada" | "juego_limpio";
const RETOS: [Clave, "seis" | "mas25" | "muro" | "limpio"][] = [
  ["seis_titulares", "seis"], ["mas_de_25", "mas25"], ["muro_o_goleada", "muro"], ["juego_limpio", "limpio"],
];

/** Los cuatro retos como se pagaron y lo que subió el presupuesto (D6). */
export function LogrosJornada({ j }: { j: JornadaPasada }) {
  const umbral = j.retos.umbral ?? 25;
  return (
    <View style={e.logros} testID="fantasy-jornada-retos">
      {RETOS.map(([clave, nombre]) => {
        const si = (j.retos[clave] ?? 0) > 0;
        const texto = t.fantasy.retos.nombre[nombre].replace("{n}", String(umbral));
        return (
          <View key={clave} style={[e.logro, !si && e.logroNo]} accessible
            accessibilityLabel={`${texto}, ${t.fantasy.retos.estado[si ? "logrado" : "perdido"]}`}>
            <Text style={[e.logroTexto, !si && e.logroTextoNo]}>{texto}</Text>
          </View>
        );
      })}
      {j.sube > 0 ? (
        <View style={[e.logro, e.sube]} accessible accessibilityLabel={`${t.fantasy.retos.sumado}: +${j.sube}`}>
          <Text style={[e.logroTexto, e.subeTexto]}>+{j.sube}</Text>
        </View>
      ) : null}
    </View>
  );
}

const e = StyleSheet.create({
  logros: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  logro: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radio.pildora, backgroundColor: color.limaVelo },
  logroNo: { backgroundColor: color.velo },
  logroTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.limaTinta },
  logroTextoNo: { color: color.tinta3, textDecorationLine: "line-through" },
  sube: { backgroundColor: color.tinta },
  subeTexto: { color: color.lima, fontVariant: ["tabular-nums"] },
});
