/**
 * Preparar la partida · variante B «Sobre la arena» del artefacto 93 (26 dic 2026). La arena
 * cambia mientras se escoge: tocar una pelota la hace tuya y tocar al robot lo mete o lo saca.
 */
import { HILO, type ModoHilo } from "@jaffett23/reglas";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo } from "react";
import { type GestureResponderEvent, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Prenda } from "@/ui/Prenda";
import { Segmento } from "@/ui/Segmento";
import { Arena } from "./Arena";
import { type Ajustes, ajustesValidos, armarElenco, type Elenco, type GrupoPelotas } from "./elenco";
import { Icono, RobotChico } from "./Iconos";
import { Partida } from "./partida";
import { ChispasHoy } from "./PildoraChispas";
import { usePremioHoy } from "./premio";

const vibrar = () => { if (Platform.OS !== "web") void Haptics.selectionAsync(); };
const MODOS: readonly [ModoHilo, string][] = [["mira", t.hilo.modos.mira], ["mueve", t.hilo.modos.mueve], ["tiros", t.hilo.modos.tiros]];
/** Siempre la misma semilla: al escoger, las pelotas no saltan de lugar. */
const quieta = (elenco: Elenco) => new Partida(elenco, 1).cuadro();

type Props = { lado: number; grupos: GrupoPelotas[]; ajustes: Ajustes; alCambiar: (a: Ajustes) => void; alJugar: () => void };

export function Preparar({ lado, grupos, ajustes, alCambiar, alJugar }: Props) {
  const elenco = useMemo(() => armarElenco(ajustes, grupos), [ajustes, grupos]);
  const cuadro = useSharedValue(useMemo(() => quieta(elenco), [elenco]));
  useEffect(() => { cuadro.value = quieta(elenco); }, [elenco, cuadro]);
  const grupo = grupos.find((g) => g.clave === ajustes.grupo)!;
  const hoy = usePremioHoy();
  const tope = Math.min(HILO.maxBolas, grupo.pelotas.length);
  const cambia = (c: Partial<Ajustes>) => { vibrar(); alCambiar(ajustesValidos({ ...ajustes, ...c }, grupos)); };

  const tocar = (ev: GestureResponderEvent) => {
    const x = (ev.nativeEvent.locationX / lado) * 2000 - 1000, y = (ev.nativeEvent.locationY / lado) * 2000 - 1000;
    let cual = -1, cerca = 260;
    cuadro.value.bolas.forEach((b, i) => { const d = Math.hypot(b.x - x, b.y - y); if (d < cerca) { cerca = d; cual = i; } });
    const p = elenco.pelotas[cual];
    if (cual === elenco.dePronos && !p) cambia({ pronos: false });
    else if (p && cual > 0) cambia({ tuya: p.id });
  };

  return (
    <>
      <Segmento opciones={MODOS} valor={ajustes.modo} alCambiar={(modo) => cambia({ modo })} />
      <View style={{ width: lado, height: lado, alignSelf: "center" }}>
        <View onStartShouldSetResponder={() => true} onResponderRelease={tocar} testID="hilo-arena-preparar">
          <View pointerEvents="none"><Arena lado={lado} elenco={elenco} cuadro={cuadro} aro rotulos={{ tu: t.hilo.tu, pronos: t.hilo.pronos }} /></View>
        </View>
        {hoy ? <View style={e.hoy} pointerEvents="none"><ChispasHoy cuantas={hoy} apagada={ajustes.modo === "mira" || !ajustes.pronos} /></View> : null}
        <View style={e.cuantas} accessibilityRole="adjustable" accessibilityLabel={t.hilo.pelotas} accessibilityValue={{ min: HILO.minBolas, max: tope, now: ajustes.cuantas }}>
          <Paso cual="menos" rotulo={t.hilo.unaMenos} apagado={ajustes.cuantas <= HILO.minBolas} alPulsar={() => cambia({ cuantas: ajustes.cuantas - 1 })} />
          <Text style={e.numero}>{ajustes.cuantas}</Text>
          <Paso cual="mas" rotulo={t.hilo.unaMas} apagado={ajustes.cuantas >= tope} alPulsar={() => cambia({ cuantas: ajustes.cuantas + 1 })} />
        </View>
        <Pressable style={[e.robot, ajustes.pronos && e.robotSi]} onPress={() => cambia({ pronos: !ajustes.pronos })} accessibilityRole="switch" accessibilityState={{ checked: ajustes.pronos }} accessibilityLabel={t.hilo.juegaPronos} testID="hilo-pronos">
          <RobotChico activo={ajustes.pronos} />
        </Pressable>
      </View>
      <View style={e.quien}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={e.fila} contentContainerStyle={e.filaDentro} accessibilityRole="tablist">
          {grupos.map((g) => {
            const si = g.clave === ajustes.grupo;
            return (
              <Pressable key={g.clave} onPress={() => cambia({ grupo: g.clave })} style={[e.chip, si && e.chipSi]} accessibilityRole="tab" accessibilityState={{ selected: si }} testID={`hilo-grupo-${g.clave}`}>
                <Text style={[e.chipTexto, si && e.chipTextoSi]}>{g.nombre}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView key={ajustes.grupo} horizontal showsHorizontalScrollIndicator={false} style={e.fila} contentContainerStyle={e.filaDentro} accessibilityRole="radiogroup">
          {grupo.pelotas.map((p) => {
            const si = p.id === ajustes.tuya;
            return (
              <Pressable key={p.id} onPress={() => cambia({ tuya: p.id })} style={[e.equipo, si && e.equipoSi]} accessibilityRole="radio" accessibilityState={{ checked: si }} accessibilityLabel={p.nombre} testID={`hilo-equipo-${p.sigla}`}>
                <Prenda deporte={p.deporte} c1={p.c1} c2={p.c2} patron={p.patron} tamano={30} />
                <Text style={[e.sigla, si && e.siglaSi]} numberOfLines={1}>{p.sigla}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <View style={e.jugar}><Boton texto={t.hilo.jugar} alPulsar={alJugar} testID="hilo-jugar" /></View>
    </>
  );
}

function Paso({ cual, rotulo, apagado, alPulsar }: { cual: "mas" | "menos"; rotulo: string; apagado: boolean; alPulsar: () => void }) {
  return (
    <Pressable onPress={alPulsar} disabled={apagado} style={[e.paso, apagado && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel={rotulo} accessibilityState={{ disabled: apagado }} testID={`hilo-${cual}`}>
      <Icono cual={cual} />
    </Pressable>
  );
}

const e = StyleSheet.create({
  hoy: { position: "absolute", right: 0, top: 0 },
  cuantas: { position: "absolute", left: 0, bottom: 0, flexDirection: "row", alignItems: "center", padding: 3, borderRadius: 18, backgroundColor: color.flotante },
  paso: { width: 44, height: 44, borderRadius: radio.boton, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  numero: { width: 32, textAlign: "center", fontFamily: fuente.titulo, fontSize: 23, color: color.tinta },
  robot: { position: "absolute", right: 0, bottom: 0, width: 50, height: 50, borderRadius: 18, backgroundColor: color.flotante, borderWidth: 2, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  robotSi: { borderColor: color.magenta },
  quien: { gap: 10 },
  // Las filas llegan a la orilla de la pantalla; el margen va por dentro.
  fila: { marginHorizontal: -16, flexGrow: 0 },
  filaDentro: { paddingHorizontal: 16, gap: 6 },
  chip: { paddingHorizontal: 13, minHeight: 36, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.velo },
  chipSi: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta2 },
  chipTextoSi: { color: "#fff" },
  equipo: { width: 62, paddingTop: 7, paddingBottom: 5, alignItems: "center", gap: 2, borderRadius: 16, backgroundColor: color.flotante, borderWidth: 2, borderColor: "transparent" },
  equipoSi: { borderColor: color.magenta },
  sigla: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  siglaSi: { color: color.magentaTinta },
  jugar: { marginTop: "auto" },
});
