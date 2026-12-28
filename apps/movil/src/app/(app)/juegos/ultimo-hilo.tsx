/**
 * JAFFETT23 · Último hilo, el primer minijuego (artefactos 92 y 93 · docs/etapa-6/decisiones.md §24)
 * ---------------------------------------------------------------------------
 * Una sola pantalla: se prepara sobre la arena y se juega ahí mismo. No cabe la barra de abajo
 * (ver _layout): la ✕ regresa de la partida a preparar, y de preparar a Juegos.
 * La primera victoria del día contra Pronos paga Chispas (093, juegos/premio.ts). No guarda marcas.
 */
import { Redirect, useIsFocused, useRouter } from "expo-router";
import { useEffect, useEffectEvent, useState } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMinijuegos } from "@/juegos/abierto";
import { type Ajustes, ajustesValidos, armarElenco, type Elenco, recordar, useGrupos } from "@/juegos/elenco";
import { Icono } from "@/juegos/Iconos";
import { Juego } from "@/juegos/Juego";
import { Preparar } from "@/juegos/Preparar";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Luces } from "@/ui/Luces";
import { useEscritorio } from "@/ui/pantalla";

/** Todo lo que no es la arena, en Preparar: cabeza, modos, chips, equipos, botón y separaciones. */
const LO_DEMAS = 336;

export default function UltimoHilo() {
  const margen = useSafeAreaInsets(), { width, height } = useWindowDimensions();
  const router = useRouter(), enfocada = useIsFocused(), escritorio = useEscritorio();
  const funcion = useMinijuegos();
  const { grupos, cargando } = useGrupos();
  const [elegidos, setElegidos] = useState<Ajustes | null>(null);
  const [jugando, setJugando] = useState<Elenco | null>(null);
  const ajustes = ajustesValidos(elegidos, grupos);
  const ancho = Math.min(520, width - (escritorio ? 260 : 0)) - 32;
  const lado = Math.floor(Math.max(200, Math.min(ancho, height - margen.top - margen.bottom - LO_DEMAS)));

  const atras = () => { if (jugando) setJugando(null); else router.navigate("/pronos"); };
  const atrasAndroid = useEffectEvent(() => { atras(); return true; });
  useEffect(() => {
    if (!enfocada || Platform.OS === "web") return;
    const s = BackHandler.addEventListener("hardwareBackPress", () => atrasAndroid());
    return () => s.remove();
  }, [enfocada]);

  if (!funcion.cargando && !funcion.activa) return <Redirect href="/pronos" />;
  return (
    <View style={e.pantalla}>
      <Luces />
      <View style={[e.columna, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + 16 }]}>
        <View style={e.cabeza}>
          <Text style={e.titulo} accessibilityRole="header">{t.hilo.titulo}</Text>
          <Pressable onPress={atras} style={e.cerrar} accessibilityRole="button" accessibilityLabel={t.hilo.cerrar} testID="hilo-cerrar"><Icono cual="cerrar" /></Pressable>
        </View>
        {cargando || funcion.cargando ? <ActivityIndicator color={color.magenta} style={{ marginTop: 40 }} />
          : jugando ? <Juego lado={lado} elenco={jugando} activo={enfocada} />
          : <Preparar lado={lado} grupos={grupos} ajustes={ajustes} alCambiar={(a) => { recordar(a); setElegidos(a); }} alJugar={() => setJugando(armarElenco(ajustes, grupos))} />}
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo, alignItems: "center" },
  columna: { flex: 1, width: "100%", maxWidth: 520, paddingHorizontal: 16, gap: 14 },
  cabeza: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", height: 44 },
  titulo: { fontFamily: fuente.titulo, fontSize: 28, color: color.tinta, letterSpacing: -0.6 },
  cerrar: { width: 44, height: 44, marginRight: -10, alignItems: "center", justifyContent: "center" },
});
