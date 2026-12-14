/**
 * La tabla de una liga · variante Podio: los tres primeros con su Blobatar en
 * grande y los demás en filas densas. Tocar «J» o «Total» cambia el orden.
 * Tu fila, si no está en el podio, la fija la pantalla al pie.
 */
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { useNombre } from "@/persona/datos";
import { Cara } from "@/persona/Persona";
import { useEsCampeon } from "@/campeones/datos";
import { Sello } from "@/campeones/Sello";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import type { Ambito, FilaTabla, Orden } from "./datos";

type Props = {
  filas: FilaTabla[] | undefined; cargando: boolean;
  ambito: Ambito; alAmbito: (a: Ambito) => void;
  orden: Orden; alOrden: (o: Orden) => void;
  jornadaCorta: string;
};

export function Fila({ f, orden }: { f: FilaTabla; orden: Orden }) {
  const nombre = useNombre();
  const campeon = useEsCampeon()(f.usuario);
  return (
    <View style={[e.fila, f.soy_yo && e.yo]} testID={f.soy_yo ? "tabla-yo" : undefined}>
      <Text style={[e.puesto, f.soy_yo && e.textoYo]}>{f.puesto}</Text>
      <Cara usuario={f.usuario} semilla={f.semilla} esIa={f.es_ia} tamano={26} />
      <View style={e.nombreColumna}>
        <View style={e.nombreCaja}>
          <Text style={[e.nombre, f.soy_yo && e.textoYo]} numberOfLines={1}>{nombre(f.usuario)}</Text>
          {f.es_ia ? <View style={e.ia}><Text style={e.iaTexto}>IA</Text></View> : null}
        </View>
        {campeon ? <Sello chico /> : null}
      </View>
      <Text style={[e.jornada, orden === "jornada" && e.cifraFuerte]}>{f.jornada}</Text>
      <Text style={[e.total, orden === "temporada" && e.cifraFuerte]}>{f.total}</Text>
    </View>
  );
}

export function Tabla({ filas, cargando, ambito, alAmbito, orden, alOrden, jornadaCorta }: Props) {
  const nombre = useNombre();
  const campeon = useEsCampeon();
  const lista = filas ?? [];
  const conPodio = lista.length >= 3;
  const podio = conPodio ? lista.slice(0, 3) : [];
  const resto = conPodio ? lista.slice(3) : lista;
  const jugadores = lista[0]?.jugadores ?? 0;
  const cifra = (f: FilaTabla) => (orden === "jornada" ? f.jornada : f.total);

  const lugar = (f: FilaTabla, primero: boolean) => (
    <Vidrio key={f.usuario_id} style={[e.lugar, primero ? e.lugarUno : {}, f.soy_yo ? e.lugarYo : {}]}>
      <View style={[e.medalla, primero && e.medallaUno]}><Text style={e.medallaTexto}>{f.puesto}</Text></View>
      {/* Dentro de una View: un SVG suelto queda por debajo del desenfoque del vidrio en la web. */}
      <View><Cara usuario={f.usuario} semilla={f.semilla} esIa={f.es_ia} tamano={primero ? 50 : 38} /></View>
      <Text style={e.lugarNombre} numberOfLines={1}>{nombre(f.usuario)}</Text>
      {campeon(f.usuario) ? <View style={e.lugarSello}><Sello chico /></View> : null}
      <Text style={e.lugarCifra}>{cifra(f)}</Text>
    </Vidrio>
  );

  return (
    <View style={e.caja}>
      <Segmento<Ambito> opciones={[["pais", t.liga.pais], ["amigos", t.liga.amigos]]} valor={ambito} alCambiar={alAmbito} />
      {cargando ? <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} /> : (
        <>
          {conPodio ? <View style={e.podio}>{lugar(podio[1]!, false)}{lugar(podio[0]!, true)}{lugar(podio[2]!, false)}</View> : null}
          <Vidrio style={e.lista}>
            <View style={[e.fila, e.cabecera]}>
              <Text style={e.puesto} />
              <Text style={[e.cab, { flex: 1 }]} numberOfLines={1}>{jugadores} {jugadores === 1 ? t.liga.jugador : t.liga.jugadores}</Text>
              <Pressable onPress={() => alOrden("jornada")} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: orden === "jornada" }} testID="orden-jornada">
                <Text style={[e.cab, e.cabJornada, orden === "jornada" && e.cabActiva]}>{jornadaCorta}</Text>
              </Pressable>
              <Pressable onPress={() => alOrden("temporada")} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: orden === "temporada" }} testID="orden-temporada">
                <Text style={[e.cab, e.cabTotal, orden === "temporada" && e.cabActiva]}>{t.liga.total}</Text>
              </Pressable>
            </View>
            {resto.map((f, i) => (
              <View key={f.usuario_id} style={i > 0 && !f.soy_yo && !resto[i - 1]!.soy_yo ? e.linea : undefined}><Fila f={f} orden={orden} /></View>
            ))}
            {resto.length === 0 && conPodio ? null : resto.length === 0 ? <Text style={e.vacio}>{t.liga.tablaVacia}</Text> : null}
          </Vidrio>
        </>
      )}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { gap: 10 },
  podio: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  lugar: { flex: 1, alignItems: "center", gap: 3, paddingTop: 10, paddingBottom: 9, paddingHorizontal: 4, borderRadius: 18 },
  lugarUno: { flex: 1.15, paddingTop: 16 },
  lugarYo: { borderColor: color.magenta, borderWidth: 1.5 },
  medalla: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: color.tinta3 },
  medallaUno: { backgroundColor: color.magenta },
  medallaTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: "#fff" },
  lugarNombre: { fontFamily: fuente.textoFuerte, fontSize: 11.5, color: color.tinta, maxWidth: "100%" },
  lugarCifra: { fontFamily: fuente.titulo, fontSize: 18, color: color.tinta, fontVariant: ["tabular-nums"] },
  lista: { paddingVertical: 6, paddingHorizontal: 4, borderRadius: 20 },
  fila: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingHorizontal: 8 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  yo: { backgroundColor: "#FDEAF4", borderRadius: 12 },
  textoYo: { color: color.magentaTinta, fontFamily: fuente.textoNegro },
  puesto: { width: 24, textAlign: "right", fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  nombreColumna: { flex: 1, minWidth: 0, gap: 2 },
  nombreCaja: { minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 },
  lugarSello: { alignItems: "center" },
  nombre: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta, flexShrink: 1 },
  jornada: { width: 34, textAlign: "right", fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, fontVariant: ["tabular-nums"] },
  total: { width: 42, textAlign: "right", fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, fontVariant: ["tabular-nums"] },
  cifraFuerte: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta },
  cabecera: { paddingVertical: 4 },
  cab: { fontFamily: fuente.textoNegro, fontSize: 10, letterSpacing: 0.6, textTransform: "uppercase", color: color.tinta3 },
  cabJornada: { width: 34, textAlign: "right" },
  cabTotal: { width: 42, textAlign: "right" },
  cabActiva: { color: color.tinta },
  ia: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: color.lima },
  iaTexto: { fontFamily: fuente.textoNegro, fontSize: 9, letterSpacing: 0.5, color: color.limaTinta },
  vacio: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, padding: 12 },
});
