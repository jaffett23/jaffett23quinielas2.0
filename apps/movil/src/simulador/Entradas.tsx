/**
 * Por dónde se llega al simulador (D8, 14 de diciembre de 2026): siempre desde la
 * pestaña «Liga» de la NFL, y con la tarjeta «La raya» (4A) en Inicio desde la
 * semana 16 hasta el Super Bowl. Las dos se apagan con `funciones_activas.simulador`.
 */
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { equiposConConferencia, escenarioVacio, porcentajeTexto, resolverSimulador, semanaActual } from "@jaffett23/reglas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useFuncion } from "@/ui/funciones";
import { Vidrio } from "@/ui/Vidrio";
import { useSimulador, useTuEquipo, type Simulador } from "./datos";
import { useSimuladorFutbol } from "./datosFutbol";
import { useEquipos } from "@/vivo/datos";
import { Jersey } from "./PiezasFutbol";
import { Casco, Raya } from "./Piezas";

const Flecha = () => <Svg width={8} height={14} viewBox="0 0 8 14"><Path d="M1 1l6 6-6 6" stroke={color.tinta3} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>;

/** La fila de la pestaña «Liga» de la NFL. */
export function EntradaSimulador() {
  const router = useRouter();
  const { activa } = useFuncion("simulador");
  const sim = useSimulador();
  const [mio] = useTuEquipo(sim.data?.equipos);
  if (!activa || !sim.data) return null;
  const eq = mio ? sim.data.equipos.find((x) => x.id === mio) : undefined;
  return (
    <Pressable onPress={() => router.navigate("/simulador/nfl")} accessibilityRole="button" accessibilityLabel={t.simulador.entrada} testID="entrada-simulador">
      <Vidrio style={e.entrada}>
        <Text style={e.entradaTexto}>{t.simulador.entrada}</Text>
        {eq ? <View style={e.entradaEquipo}><Casco e={eq} tamano={22} /><Text style={e.entradaCifra}>{porcentajeTexto(sim.data.simulacion.equipos[eq.id]?.playoffs)}</Text></View> : null}
        <Flecha />
      </Vidrio>
    </Pressable>
  );
}

/**
 * La fila de la pestaña «Liga» de la Champions y de la Liga MX (paso 5, 18 y 21 de diciembre de 2026): tu equipo
 * favorito de esa liga con su probabilidad de ser campeón o, si no tienes, el favorito.
 */
export function EntradaChampions({ liga = "champions" }: { liga?: "champions" | "liga-mx" }) {
  const router = useRouter();
  const { activa } = useFuncion("simulador");
  const sim = useSimuladorFutbol(liga);
  const favoritos = useEquipos();
  if (!activa || !sim.data) return null;
  const d = sim.data;
  const ids = new Set(d.equipos.map((x) => x.id));
  const mio = favoritos.data?.equipos.find((x) => x.favorito && x.liga_clave === liga && ids.has(String(x.id)));
  const id = mio ? String(mio.id) : Object.entries(d.simulacion.equipos).sort((a, b) => b[1].campeon - a[1].campeon)[0]?.[0];
  const eq = d.equipos.find((x) => x.id === id);
  const texto = liga === "liga-mx" ? t.simuladorMx.entrada : t.simuladorUcl.entrada;
  return (
    <Pressable onPress={() => router.navigate(liga === "liga-mx" ? "/simulador/liga-mx" : "/simulador/champions")} accessibilityRole="button" accessibilityLabel={texto} testID={`entrada-${liga}`}>
      <Vidrio style={e.entrada}>
        <Text style={e.entradaTexto}>{texto}</Text>
        {eq ? <View style={e.entradaEquipo}><Jersey e={eq} tamano={22} /><Text style={e.entradaCifra}>{porcentajeTexto(d.simulacion.equipos[eq.id]?.campeon)}</Text></View> : null}
        <Flecha />
      </Vidrio>
    </Pressable>
  );
}

/** ¿Toca enseñar la tarjeta en Inicio? De la semana 16 a la final de la temporada. */
export function tarjetaVisible(d: Simulador | null | undefined, ahora: number): boolean {
  if (!d) return false;
  const semana = semanaActual(d.simulacion.pendientes);
  if (semana != null) return semana >= 16;
  // Sin pendientes: la postemporada. Unas seis semanas, hasta el Super Bowl.
  return ahora - Date.parse(d.simulacion.calculado_en) < 45 * 86_400_000;
}

/** 4A · La raya: los sembrados 5 a 9 de tu conferencia alrededor del corte. */
export function TarjetaRaya({ ahora }: { ahora: number }) {
  const router = useRouter();
  const { activa } = useFuncion("simulador");
  const sim = useSimulador();
  const [mio] = useTuEquipo(sim.data?.equipos);
  const d = sim.data;
  const r = useMemo(() => (d ? resolverSimulador(equiposConConferencia(d.equipos), d.simulacion, escenarioVacio()) : null), [d]);
  if (!activa || !d || !r || !tarjetaVisible(d, ahora)) return null;
  const equipos = Object.fromEntries(d.equipos.map((x) => [x.id, x]));
  const conf = mio && equipos[mio]?.division.startsWith("NFC") ? "NFC" : "AFC";
  const orden = [...r.siembra[conf].sembrados, ...r.siembra[conf].fuera].slice(4, 9);
  const semana = semanaActual(d.simulacion.pendientes);
  return (
    <Pressable onPress={() => router.navigate("/simulador/nfl")} accessibilityRole="button" accessibilityLabel={t.simulador.entrada} testID="tarjeta-simulador">
      <Vidrio style={e.tarjeta}>
        <View style={e.tarjetaCabeza}>
          <Text style={e.tarjetaTitulo}>{t.simulador.titulo} · NFL</Text>
          <Text style={e.tarjetaSemana}>{semana != null ? t.simulador.semanaLarga(semana) : conf}</Text>
        </View>
        {orden.map((id, k) => (
          <View key={id}>
            {k === 3 ? <Raya texto={t.simulador.laRaya} /> : null}
            <View style={[e.siembra, id === mio && e.mia]}>
              <Text style={e.lugar}>{k + 5}</Text>
              <Casco e={equipos[id]} tamano={22} />
              <Text style={e.nombre} numberOfLines={1}>{equipos[id]?.corto ?? id}</Text>
              <Text style={e.pct}>{porcentajeTexto(d.simulacion.equipos[id]?.playoffs)}</Text>
            </View>
          </View>
        ))}
      </Vidrio>
    </Pressable>
  );
}

const e = StyleSheet.create({
  entrada: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 20 },
  entradaTexto: { flex: 1, fontFamily: fuente.titulo, fontSize: 16, color: color.tinta },
  entradaEquipo: { flexDirection: "row", alignItems: "center", gap: 6 },
  entradaCifra: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta, fontVariant: ["tabular-nums"] },
  tarjeta: { borderRadius: radio.tarjeta, padding: 14 },
  tarjetaCabeza: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 },
  tarjetaTitulo: { fontFamily: fuente.titulo, fontSize: 17, color: color.tinta },
  tarjetaSemana: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  siembra: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 12 },
  mia: { backgroundColor: color.limaVelo },
  lugar: { width: 18, fontFamily: fuente.titulo, fontSize: 15, color: color.tinta3 },
  nombre: { flex: 1, fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  pct: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta, fontVariant: ["tabular-nums"] },
});
