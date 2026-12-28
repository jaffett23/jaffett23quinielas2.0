/**
 * El menú de minijuegos, arriba de la pestaña Juegos · variante A «Tarjetas» del artefacto 93
 * (26 dic 2026): una tarjeta por juego, con una partida que corre sola. Con uno solo ocupa todo
 * el ancho; al segundo, la fila se desliza.
 */
import { useIsFocused } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion, useSharedValue } from "react-native-reanimated";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Arena } from "./Arena";
import { useCuadros } from "./cuadros";
import { ajustesValidos, armarElenco, type Elenco, useGrupos } from "./elenco";
import { Partida } from "./partida";
import { ChispasHoy } from "./PildoraChispas";
import { usePremioHoy } from "./premio";

const LADO = 196;

export function TarjetaHilo({ alAbrir, aLaVista }: { alAbrir: () => void; aLaVista: boolean }) {
  const { grupos, cargando } = useGrupos();
  const hoy = usePremioHoy();
  return (
    <Pressable onPress={alAbrir} style={({ pressed }) => [e.tarjeta, pressed && { transform: [{ scale: 0.98 }] }]} accessibilityRole="button" accessibilityLabel={`${t.hilo.titulo}. ${t.hilo.jugar}`} testID="tarjeta-hilo">
      {cargando ? null : <View style={e.arena} pointerEvents="none"><Muestra elenco={armarElenco(ajustesValidos({ modo: "mira", cuantas: 4, pronos: false }, grupos), grupos)} aLaVista={aLaVista} /></View>}
      <View style={e.cabeza}>
        <Text style={e.titulo}>{t.hilo.titulo.replace(" ", "\n")}</Text>
        {hoy ? <ChispasHoy cuantas={hoy} /> : null}
      </View>
      <View style={e.boton}><Text style={e.botonTexto}>{t.hilo.jugar}</Text></View>
    </Pressable>
  );
}

function Muestra({ elenco: nuevo, aLaVista }: { elenco: Elenco; aLaVista: boolean }) {
  const [elenco] = useState(nuevo);
  const partida = useRef<Partida | null>(null);
  const [primero] = useState(() => new Partida(elenco, 21).cuadro());
  const cuadro = useSharedValue(primero);
  const espera = useRef(0);
  const quieto = useReducedMotion();
  useCuadros(useIsFocused() && aLaVista && !quieto, (dt) => {
    partida.current ??= new Partida(elenco, 21);
    partida.current.avanza(dt, true);
    if (partida.current.e.fin && (espera.current += dt) > 1.2) { partida.current = new Partida(elenco); espera.current = 0; }
    cuadro.value = partida.current.cuadro();
  });
  return <Arena lado={LADO} elenco={elenco} cuadro={cuadro} />;
}

const e = StyleSheet.create({
  tarjeta: { height: 172, borderRadius: radio.tarjeta, backgroundColor: color.tinta, overflow: "hidden", padding: 18, justifyContent: "space-between", alignItems: "flex-start" },
  arena: { position: "absolute", right: -34, top: -12 },
  cabeza: { gap: 8, alignItems: "flex-start" },
  titulo: { fontFamily: fuente.titulo, fontSize: 25, lineHeight: 26, letterSpacing: -0.7, color: "#fff" },
  boton: { height: 40, paddingHorizontal: 20, borderRadius: radio.boton, backgroundColor: color.magenta, justifyContent: "center" },
  botonTexto: { fontFamily: fuente.textoNegro, fontSize: 15, color: "#fff" },
});
