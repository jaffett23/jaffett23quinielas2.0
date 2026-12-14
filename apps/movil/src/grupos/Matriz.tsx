/**
 * La tabla ancha de un grupo: a la izquierda, fijo, el puesto y quién; en medio,
 * una columna por jornada (o por partido) que se desliza; a la derecha, fijo, el
 * total. Las tres partes comparten el alto de fila para quedar alineadas.
 * Opcionalmente, el podio de los tres primeros arriba.
 */
import { type ComponentRef, type ReactNode, useRef } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { color, fuente } from "@/tema";
import { useNombre } from "@/persona/datos";
import { Cara } from "@/persona/Persona";
import { Vidrio } from "@/ui/Vidrio";
import { useEsCampeon } from "@/campeones/datos";
import { Sello } from "@/campeones/Sello";

export type FilaMatriz = { usuario: string; es_ia: boolean; semilla: number | null; soy_yo: boolean; puesto: number; total: number; celdas: ReactNode[]; extra?: ReactNode };
type Props = { columnas: { clave: string; titulo: ReactNode }[]; filas: FilaMatriz[]; rotuloTotal: string; rotuloGente: string; ancho?: number; alFinal?: boolean; altoCab?: number; extra?: { titulo: ReactNode; ancho: number } };

const ALTO = 40;

export function Podio({ filas }: { filas: FilaMatriz[] }) {
  const nombre = useNombre();
  const campeon = useEsCampeon();
  if (filas.length < 3) return null;
  const lugar = (f: FilaMatriz, primero: boolean) => (
    <Vidrio key={f.usuario} style={[e.lugar, primero ? e.lugarUno : {}, f.soy_yo ? e.lugarYo : {}]}>
      <View style={[e.medalla, primero && e.medallaUno]}><Text style={e.medallaTexto}>{f.puesto}</Text></View>
      <View><Cara usuario={f.usuario} semilla={f.semilla} esIa={f.es_ia} tamano={primero ? 48 : 36} /></View>
      <Text style={e.lugarNombre} numberOfLines={1}>{nombre(f.usuario)}</Text>
      {campeon(f.usuario) ? <Sello chico /> : null}
      <Text style={e.lugarCifra}>{f.total}</Text>
    </Vidrio>
  );
  return <View style={e.podio} testID="grupo-podio">{lugar(filas[1]!, false)}{lugar(filas[0]!, true)}{lugar(filas[2]!, false)}</View>;
}

export function Matriz({ columnas, filas, rotuloTotal, rotuloGente, ancho = 38, alFinal, altoCab = 26, extra }: Props) {
  const tira = useRef<ComponentRef<typeof ScrollView>>(null);
  const nombre = useNombre();
  const campeon = useEsCampeon();
  const fondo = (f: FilaMatriz) => (f.soy_yo ? e.yo : null);
  return (
    <Vidrio style={e.caja}>
      <View style={[e.fijo, extra && e.fijoCorto]}>
        <View style={[e.celdaGente, { height: altoCab }]}><Text style={e.cab} numberOfLines={1}>{rotuloGente}</Text></View>
        {filas.map((f) => (
          <View key={f.usuario} style={[e.celdaGente, e.linea, fondo(f), f.soy_yo && e.yoIzq]} testID={f.soy_yo ? "matriz-yo" : undefined}>
            <Text style={[e.puesto, f.soy_yo && e.textoYo]}>{f.puesto}</Text>
            <Cara usuario={f.usuario} semilla={f.semilla} esIa={f.es_ia} tamano={24} />
            {campeon(f.usuario) ? (
              <View style={e.nombreSello}>
                <Text style={[e.nombre, e.nombreConSello, f.soy_yo && e.textoYo]} numberOfLines={1}>{nombre(f.usuario)}</Text>
                <Sello chico />
              </View>
            ) : <Text style={[e.nombre, f.soy_yo && e.textoYo]} numberOfLines={1}>{nombre(f.usuario)}</Text>}
            {f.es_ia ? <View style={e.ia}><Text style={e.iaTexto}>IA</Text></View> : null}
          </View>
        ))}
      </View>
      <ScrollView ref={tira} horizontal showsHorizontalScrollIndicator={false} style={e.medio} onContentSizeChange={() => { if (alFinal) tira.current?.scrollToEnd({ animated: false }); }} testID="matriz-columnas">
        <View>
          <View style={[e.filaCeldas, { height: altoCab }]}>{columnas.map((c) => <View key={c.clave} style={[e.celda, { width: ancho }]}>{typeof c.titulo === "string" ? <Text style={e.cab}>{c.titulo}</Text> : c.titulo}</View>)}</View>
          {filas.map((f) => (
            <View key={f.usuario} style={[e.filaCeldas, e.linea, fondo(f)]}>
              {f.celdas.map((celda, i) => <View key={columnas[i]?.clave ?? i} style={[e.celda, { width: ancho }]}>{celda}</View>)}
            </View>
          ))}
        </View>
      </ScrollView>
      {extra ? (
        <View style={{ width: extra.ancho }}>
          <View style={[e.celda, { height: altoCab }]}>{typeof extra.titulo === "string" ? <Text style={e.cab}>{extra.titulo}</Text> : extra.titulo}</View>
          {filas.map((f) => <View key={f.usuario} style={[e.celda, e.linea, fondo(f), { height: ALTO }]}>{f.extra ?? null}</View>)}
        </View>
      ) : null}
      <View style={e.fijoDer}>
        <View style={[e.celdaTotal, { height: altoCab }]}><Text style={[e.cab, e.cabTotal]}>{rotuloTotal}</Text></View>
        {filas.map((f) => <View key={f.usuario} style={[e.celdaTotal, e.linea, fondo(f), f.soy_yo && e.yoDer]}><Text style={[e.total, f.soy_yo && e.textoYo]}>{f.total}</Text></View>)}
      </View>
    </Vidrio>
  );
}

const e = StyleSheet.create({
  caja: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 4, borderRadius: 20 },
  fijo: { width: 150 },
  fijoCorto: { width: 134 },
  medio: { flex: 1 },
  fijoDer: { width: 48 },
  celdaGente: { height: ALTO, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 6 },
  filaCeldas: { height: ALTO, flexDirection: "row", alignItems: "center" },
  celda: { alignItems: "center", justifyContent: "center" },
  celdaTotal: { height: ALTO, alignItems: "flex-end", justifyContent: "center", paddingRight: 8 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  yo: { backgroundColor: "#FDEAF4" },
  yoIzq: { borderTopLeftRadius: 12, borderBottomLeftRadius: 12 },
  yoDer: { borderTopRightRadius: 12, borderBottomRightRadius: 12 },
  textoYo: { color: color.magentaTinta, fontFamily: fuente.textoNegro },
  cab: { fontFamily: fuente.textoNegro, fontSize: 9.5, letterSpacing: 0.4, textTransform: "uppercase", color: color.tinta3 },
  cabTotal: { color: color.tinta },
  puesto: { width: 18, textAlign: "right", fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  nombre: { flexShrink: 1, fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta },
  nombreSello: { flexShrink: 1, minWidth: 0, gap: 1 },
  nombreConSello: { fontSize: 12, lineHeight: 15 },
  total: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta, fontVariant: ["tabular-nums"] },
  ia: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 5, backgroundColor: color.lima },
  iaTexto: { fontFamily: fuente.textoNegro, fontSize: 8.5, color: color.limaTinta },
  podio: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  lugar: { flex: 1, alignItems: "center", gap: 3, paddingTop: 10, paddingBottom: 9, paddingHorizontal: 4, borderRadius: 18 },
  lugarUno: { flex: 1.15, paddingTop: 16 },
  lugarYo: { borderColor: color.magenta, borderWidth: 1.5 },
  medalla: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: color.tinta3 },
  medallaUno: { backgroundColor: color.magenta },
  medallaTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: "#fff" },
  lugarNombre: { fontFamily: fuente.textoFuerte, fontSize: 11.5, color: color.tinta, maxWidth: "100%" },
  lugarCifra: { fontFamily: fuente.titulo, fontSize: 18, color: color.tinta, fontVariant: ["tabular-nums"] },
});
