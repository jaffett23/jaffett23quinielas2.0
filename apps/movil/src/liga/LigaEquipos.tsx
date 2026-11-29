/**
 * La pestaña «Liga»: las posiciones de los EQUIPOS y los líderes, en una
 * columna (variante A). «Tabla» es de los jugadores de la quiniela; esto es de
 * la liga. En el futbol, una tabla única con la zona de cada puesto al canto;
 * en la NFL, las ocho divisiones con récord, casa, visita y racha.
 */
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente } from "@/tema";
import { idioma, t } from "@/textos";
import { Prenda } from "@/ui/Prenda";
import { Vidrio } from "@/ui/Vidrio";
import type { Lider, LigaEquipos as Datos, Posicion, TipoLider, Zona } from "./datos";

const TONO_ZONA: Record<Zona, string> = { champions: color.azul, directo: color.azul, europa: "#E8A100", playoff: "#E8A100", conference: color.verde, liguilla: color.magenta, descenso: color.rojo };
const GRUPOS: TipoLider[] = ["goles", "asistencias", "amarillas", "rojas"];
const RUMBO: Record<string, string> = { East: "Este", West: "Oeste", North: "Norte", South: "Sur" };
const es = idioma === "es";
const division = (d: string) => (es ? d.replace(/\b(East|West|North|South)\b/, (x) => RUMBO[x] ?? x) : d);
const racha = (r: string | null | undefined) => (!r ? "" : es ? r.replace(/^W/, "G").replace(/^L/, "P").replace(/^T/, "E") : r);
const signo = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function Forma({ forma }: { forma: string }) {
  return (
    <View style={e.forma} accessibilityLabel={forma.split("").join(" ")}>
      {forma.split("").map((x, i) => <View key={i} style={[e.punto, { backgroundColor: x === "G" ? color.verde : x === "P" ? color.rojo : color.tinta3 }]} />)}
    </View>
  );
}

function Equipo({ f, deporte }: { f: Posicion | Lider; deporte: string }) {
  return (
    <View style={e.equipo}>
      <Prenda deporte={deporte} c1={f.c1} c2={f.c2} patron={f.patron} tamano={20} />
      <Text style={e.nombre} numberOfLines={1}>{f.nombre ?? f.abrev ?? "—"}</Text>
    </View>
  );
}

function Futbol({ filas, deporte }: { filas: Posicion[]; deporte: string }) {
  const zonas = [...new Set(filas.map((f) => f.zona).filter((z): z is Zona => !!z))];
  const nombres = t.liga.zona as Record<string, string>;
  return (
    <>
      <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.liga.posiciones}</Text><Text style={e.tenue}>{filas.length} {t.liga.equipos}</Text></View>
      <Vidrio style={e.lista}>
        <View style={e.fila}>
          <Text style={e.puesto} /><Text style={[e.cab, e.crece]}>{t.liga.equipo}</Text>
          <Text style={[e.cab, e.col]}>{t.liga.pj}</Text><Text style={[e.cab, e.col]}>{t.liga.dg}</Text><Text style={[e.cab, e.col]}>{t.liga.pts}</Text><Text style={[e.cab, e.colForma]}>{t.liga.ult5}</Text>
        </View>
        {filas.map((f, i) => (
          <View key={f.equipo} style={[e.fila, i > 0 && e.linea]}>
            {/* El canto de color dice a qué clasifica ese puesto; la leyenda va debajo. */}
            <View style={[e.canto, f.zona ? { backgroundColor: TONO_ZONA[f.zona] } : null]} />
            <Text style={e.puesto}>{f.puesto}</Text>
            <View style={e.crece}><Equipo f={f} deporte={deporte} /></View>
            <Text style={[e.cifra, e.col]}>{f.pj}</Text><Text style={[e.cifra, e.col]}>{signo(f.dif ?? 0)}</Text>
            <Text style={[e.pts, e.col]}>{f.pts}</Text>
            <View style={e.colForma}><Forma forma={f.forma ?? ""} /></View>
          </View>
        ))}
      </Vidrio>
      {zonas.length > 0 ? (
        <View style={e.zonas}>
          {zonas.map((z) => <View key={z} style={e.zona}><View style={[e.zonaPunto, { backgroundColor: TONO_ZONA[z] }]} /><Text style={e.tenue}>{nombres[z] ?? z}</Text></View>)}
        </View>
      ) : null}
    </>
  );
}

function Americano({ filas, deporte }: { filas: Posicion[]; deporte: string }) {
  const divisiones = [...new Set(filas.map((f) => f.division ?? ""))];
  return (
    <>
      {divisiones.map((d) => (
        <View key={d} style={e.grupo}>
          <View style={e.rotulo}><Text style={e.rotuloTexto}>{division(d)}</Text></View>
          <Vidrio style={e.lista}>
            <View style={e.fila}>
              <Text style={e.puesto} /><Text style={[e.cab, e.crece]}>{t.liga.equipo}</Text>
              <Text style={[e.cab, e.colAncha]}>{t.liga.gpe}</Text><Text style={[e.cab, e.col]}>{t.liga.casa}</Text><Text style={[e.cab, e.col]}>{t.liga.visita}</Text><Text style={[e.cab, e.colAncha]} numberOfLines={1}>{t.liga.racha}</Text>
            </View>
            {filas.filter((f) => f.division === d).map((f, i) => (
              <View key={f.equipo} style={[e.fila, i > 0 && e.linea]}>
                <Text style={e.puesto}>{f.puesto}</Text>
                <View style={e.crece}><Equipo f={f} deporte={deporte} /></View>
                <Text style={[e.pts, e.colAncha]}>{f.g}-{f.p}{f.e ? `-${f.e}` : ""}</Text>
                <Text style={[e.cifra, e.col]}>{f.casa ?? ""}</Text><Text style={[e.cifra, e.col]}>{f.visita ?? ""}</Text>
                <Text style={[e.cifra, e.colAncha, { color: f.racha?.startsWith("W") ? color.verde : f.racha?.startsWith("L") ? color.rojoTinta : color.tinta2, fontFamily: fuente.textoNegro }]}>{racha(f.racha)}</Text>
              </View>
            ))}
          </Vidrio>
        </View>
      ))}
    </>
  );
}

function Lideres({ tipo, lista, deporte }: { tipo: TipoLider; lista: Lider[]; deporte: string }) {
  const [todos, setTodos] = useState(false);
  const nombres = t.liga.lider as Record<string, string>;
  if (lista.length === 0) return null;
  return (
    <View style={e.grupo}>
      <View style={e.rotulo}><Text style={e.rotuloTexto}>{nombres[tipo]}</Text></View>
      <Vidrio style={e.lista}>
        {lista.slice(0, todos ? 20 : 5).map((l, i) => (
          <View key={`${l.jugador}-${i}`} style={[e.fila, i > 0 && e.linea]}>
            <Text style={e.puesto}>{i + 1}</Text>
            <Text style={[e.nombre, e.crece]} numberOfLines={1}>{l.jugador}</Text>
            <View style={e.liderEquipo}><Prenda deporte={deporte} c1={l.c1} c2={l.c2} patron={l.patron} tamano={16} /><Text style={e.abrev}>{l.abrev ?? ""}</Text></View>
            <Text style={[e.pts, e.col]}>{l.cifra}</Text>
          </View>
        ))}
        {lista.length > 5 ? (
          <Pressable onPress={() => setTodos((v) => !v)} style={e.verMas} accessibilityRole="button" testID={`lideres-${tipo}-mas`}>
            <Text style={e.verMasTexto}>{todos ? t.liga.verMenos : `${t.liga.verLos} ${lista.length}`}</Text>
          </Pressable>
        ) : null}
      </Vidrio>
    </View>
  );
}

export function LigaEquipos({ datos, cargando, deporte }: { datos: Datos | null | undefined; cargando: boolean; deporte: string }) {
  if (cargando) return <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />;
  if (!datos || datos.posiciones.length === 0) return <Text style={e.vacio}>{t.liga.sinPosiciones}</Text>;
  return (
    <View style={e.caja} testID="liga-equipos">
      {deporte === "futbol" ? <Futbol filas={datos.posiciones} deporte={deporte} /> : <Americano filas={datos.posiciones} deporte={deporte} />}
      {GRUPOS.map((g) => <Lideres key={g} tipo={g} lista={datos.lideres[g] ?? []} deporte={deporte} />)}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { gap: 8 },
  grupo: { gap: 8 },
  rotulo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6, paddingTop: 4 },
  rotuloTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  lista: { paddingVertical: 4, paddingHorizontal: 4, borderRadius: 20 },
  fila: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 8 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  canto: { position: "absolute", left: 0, top: 6, bottom: 6, width: 3, borderRadius: 2 },
  puesto: { width: 20, textAlign: "right", fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  crece: { flex: 1, minWidth: 0 },
  equipo: { flexDirection: "row", alignItems: "center", gap: 7, minWidth: 0 },
  nombre: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta, flexShrink: 1 },
  cab: { fontFamily: fuente.textoNegro, fontSize: 9.5, letterSpacing: 0.5, textTransform: "uppercase", color: color.tinta3 },
  col: { width: 34, textAlign: "center" },
  colAncha: { width: 48, textAlign: "center" },
  colForma: { width: 46, alignItems: "flex-end", textAlign: "right" },
  cifra: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  pts: { fontFamily: fuente.titulo, fontSize: 14, color: color.tinta, fontVariant: ["tabular-nums"] },
  forma: { flexDirection: "row", gap: 3 },
  punto: { width: 6, height: 6, borderRadius: 3 },
  zonas: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4, paddingHorizontal: 8 },
  zona: { flexDirection: "row", alignItems: "center", gap: 5 },
  zonaPunto: { width: 8, height: 8, borderRadius: 2 },
  liderEquipo: { flexDirection: "row", alignItems: "center", gap: 4 },
  abrev: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta2 },
  verMas: { alignItems: "center", paddingVertical: 9, borderTopWidth: 1, borderTopColor: color.linea },
  verMasTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.magentaTinta },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
});
