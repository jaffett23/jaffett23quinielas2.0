/**
 * La barra de abajo: cuatro iconos y el 23 en medio. La lámpara se desliza a la
 * pestaña activa y se oculta bajo el 23. Lo seleccionado se pinta de azul.
 */
import type { Tabs } from "expo-router";
import { type ComponentProps, useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { usePendientesSociales } from "@/amigos/datos";
import { useMinijuegos } from "@/juegos/abierto";
import { VEINTITRES_MARCO, VEINTITRES_PROPORCION, VEINTITRES_TRAZO } from "@/marca/veintitres";
import { asentar, color, fuente } from "@/tema";
import { t } from "@/textos";
import { type Detras, Vidrio, VidrioEsmerilado } from "./Vidrio";

export type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const ORDEN = ["vivo", "grupos", "index", "pronos", "yo"] as const;
type Ruta = (typeof ORDEN)[number];
export type RutaPestana = Ruta;

/** El dibujo de cada pestaña; lo comparte el riel de la pantalla grande (BarraLateral). */
export function IconoPestana({ ruta, activo }: { ruta: Ruta | "juegos"; activo: boolean }) {
  const tinta = activo ? color.azul : color.tinta2;
  const acento = activo ? color.azul : color.magenta;
  const tenue = { fill: tinta, opacity: 0.2 };
  switch (ruta) {
    case "vivo": return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Rect x={2.5} y={5.5} width={19} height={14} rx={4.5} {...tenue} />
        <Path d="M10 9.7v5.6c0 .5.56.8.98.52l4.2-2.8a.62.62 0 0 0 0-1.04l-4.2-2.8a.63.63 0 0 0-.98.52z" fill={tinta} />
        <Circle cx={19.6} cy={5.2} r={2.4} fill={acento} />
      </Svg>);
    case "grupos": return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Circle cx={5} cy={6.5} r={2.1} fill={acento} /><Rect x={9} y={4.9} width={12} height={3.2} rx={1.6} fill={tinta} />
        <Circle cx={5} cy={12} r={2.1} fill={tinta} /><Rect x={9} y={10.4} width={9} height={3.2} rx={1.6} fill={tinta} />
        <Circle cx={5} cy={17.5} r={2.1} {...tenue} /><Rect x={9} y={15.9} width={6} height={3.2} rx={1.6} {...tenue} />
      </Svg>);
    // La pestaña «Juegos» (D11, 26 dic 2026): la arena de Último hilo. Su ruta sigue siendo `pronos`.
    case "juegos": return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={8.8} stroke={tinta} strokeWidth={1.8} />
        <Path d="M8.5 9.5L5 17.5M8.5 9.5L8 20M8.5 9.5L3.5 13.5M16 14.5l4-7M16 14.5L15 4" stroke={tinta} strokeWidth={1.2} />
        <Circle cx={8.5} cy={9.5} r={2.4} fill={acento} /><Circle cx={16} cy={14.5} r={2.4} fill={tinta} />
      </Svg>);
    case "pronos": return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Rect x={4.5} y={8.5} width={15} height={10.5} rx={4.5} stroke={tinta} strokeWidth={1.8} />
        <Circle cx={9.5} cy={13.5} r={1.25} fill={tinta} /><Circle cx={14.5} cy={13.5} r={1.25} fill={tinta} />
        <Path d="M12 8.5V6" stroke={tinta} strokeWidth={1.8} strokeLinecap="round" /><Circle cx={12} cy={4.3} r={1.8} fill={acento} />
      </Svg>);
    default: return (
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d="M12 4c4.4 0 7.5 2.8 7.5 7.2 0 4.9-3 8.8-7.5 8.8s-7.5-3.9-7.5-8.8C4.5 6.8 7.6 4 12 4z" {...tenue} />
        <Circle cx={9.5} cy={11.3} r={1.35} fill={tinta} /><Circle cx={14.5} cy={11.3} r={1.35} fill={tinta} />
        <Path d="M9.8 15c1.3 1.05 3.1 1.05 4.4 0" fill="none" stroke={tinta} strokeWidth={1.8} strokeLinecap="round" />
        <Circle cx={17.8} cy={5.8} r={1.7} fill={acento} />
      </Svg>);
  }
}

/** Solo Android estrena superficie: en iPhone y en la web el vidrio de siempre ya desenfoca. */
const Superficie = Platform.OS === "android" ? VidrioEsmerilado : Vidrio;

const ROTULO: Record<Ruta, string> = { vivo: t.nav.vivo, grupos: t.nav.grupos, index: t.nav.home, pronos: t.nav.pronos, yo: t.nav.yo };

/** `detras`: la vista que pasa por detrás. Solo la usa Android, para desenfocarla (ui/ConBarra.tsx). */
export function BarraInferior({ state, navigateToTab, detras }: Pick<BottomTabBarProps, "state" | "navigateToTab"> & { detras?: Detras }) {
  const margen = useSafeAreaInsets();
  const juegos = useMinijuegos().activa;
  const [ancho, setAncho] = useState(0);
  // Dentro de un grupo sigue encendida la pestaña Grupos.
  const nombre = state.routes[state.index]?.name ?? "";
  const activa = (nombre.startsWith("grupo/") ? "grupos" : nombre) as Ruta;
  // Una pantalla que no es pestaña (una liga abierta) deja la lámpara apagada, bajo el 23.
  const enBarra = ORDEN.includes(activa);
  const indice = enBarra ? ORDEN.indexOf(activa) : ORDEN.indexOf("index");
  const tramo = ancho / ORDEN.length;
  const x = useSharedValue(0);
  const luz = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(indice * tramo, asentar);
    luz.value = withTiming(!enBarra || activa === "index" ? 0 : 1, { duration: 200 });
  }, [indice, tramo, activa, enBarra, x, luz]);
  const lampara = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: luz.value }));

  const sociales = usePendientesSociales().data;
  const cuenta: Partial<Record<Ruta, number>> = { yo: sociales?.solicitudes ?? 0, grupos: sociales?.invitaciones ?? 0 };

  const ir = (ruta: Ruta) => {
    const destino = state.routes.find((r: { name: string }) => r.name === ruta);
    if (destino) navigateToTab(destino.key);
  };

  return (
    <View style={[e.contenedor, { paddingBottom: 10 + margen.bottom }]} pointerEvents="box-none">
      <Superficie style={e.barra} detras={detras}>
        <View style={e.fila} onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)}>
          {tramo > 0 && (
            <Animated.View style={[e.lampara, { width: tramo }, lampara]} pointerEvents="none">
              <View style={e.filete} />
              <Svg width={56} height={44} style={e.haz}>
                <Defs><LinearGradient id="haz" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color.magenta} stopOpacity={0.26} /><Stop offset="1" stopColor={color.magenta} stopOpacity={0} /></LinearGradient></Defs>
                <Path d="M15.7 0h24.6L56 44H0z" fill="url(#haz)" />
              </Svg>
            </Animated.View>
          )}
          {ORDEN.map((ruta) => ruta === "index" ? (
            // El 23 se dibuja FUERA del vidrio (abajo): el vidrio recorta lo que sobresale.
            // Aquí queda su hueco y el rótulo, y todo el tramo se puede tocar.
            <Pressable key={ruta} style={e.pestana} onPress={() => ir(ruta)} accessibilityRole="tab" accessibilityLabel={ROTULO[ruta]} accessibilityState={{ selected: activa === ruta }} testID="tab-home">
              <View style={e.hueco} />
              <Text style={[e.rotulo, activa === ruta && e.rotuloActivo]}>{ROTULO[ruta]}</Text>
            </Pressable>
          ) : (
            <Pressable key={ruta} style={e.pestana} onPress={() => ir(ruta)} accessibilityRole="tab" accessibilityState={{ selected: activa === ruta }} testID={`tab-${ruta}`}>
              <IconoPestana ruta={juegos && ruta === "pronos" ? "juegos" : ruta} activo={activa === ruta} />
              {(cuenta[ruta] ?? 0) > 0 ? <View style={e.globo} testID={`pendientes-${ruta}`}><Text style={e.globoTexto}>{cuenta[ruta]}</Text></View> : null}
              <Text style={[e.rotulo, activa === ruta && e.rotuloActivo]}>{juegos && ruta === "pronos" ? t.nav.juegos : ROTULO[ruta]}</Text>
            </Pressable>
          ))}
        </View>
      </Superficie>
      <View style={e.selloCapa} pointerEvents="box-none">
        <Pressable onPress={() => ir("index")} style={e.sello} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="tab-home-sello">
          <Svg width={ANCHO_23} height={ANCHO_23 / VEINTITRES_PROPORCION} viewBox={VEINTITRES_MARCO}><Path d={VEINTITRES_TRAZO} fill="#fff" /></Svg>
        </Pressable>
      </View>
    </View>
  );
}

/** El sello: un círculo de 56 con el 23 dibujado (no escrito) a 40 de ancho, casi al borde.
 *  Sobresale 16 del vidrio y su borde de abajo queda a 3 de «Inicio» (pedido el 2 de diciembre). */
const SELLO = 56;
const ANCHO_23 = 40;
const SOBRESALE = 16;
/** Lo que ocupa el sello dentro de la fila: de la orilla del vidrio (8 + 4 de relleno) a 3 sobre el rótulo. */
const HUECO = SELLO - SOBRESALE - 12;

const e = StyleSheet.create({
  globo: { position: "absolute", top: 0, right: "22%", minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: color.magenta, alignItems: "center", justifyContent: "center" },
  globoTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: "#fff" },
  // paddingTop: el espacio de lo que el 23 sobresale. Fuera de los límites de la barra, Android e iOS lo recortan.
  contenedor: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: SOBRESALE, alignItems: "center" },
  barra: { width: "100%", maxWidth: 520, borderRadius: 30 },
  fila: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  pestana: { flex: 1, alignItems: "center", gap: 3, paddingVertical: 4 },
  rotulo: { fontFamily: fuente.textoFuerte, fontSize: 10, color: color.tinta2 },
  rotuloActivo: { color: color.azul },
  hueco: { height: HUECO },
  // Arriba del todo del contenedor: sobresale SOBRESALE px del vidrio y su borde de abajo cae sobre el hueco, sin tapar «Inicio».
  selloCapa: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center" },
  sello: { width: SELLO, height: SELLO, borderRadius: SELLO / 2, backgroundColor: color.magenta, alignItems: "center", justifyContent: "center", shadowColor: color.magenta, shadowOpacity: 0.55, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  lampara: { position: "absolute", top: -8, height: 52, alignItems: "center" },
  filete: { width: 26, height: 3, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: color.magenta },
  haz: { position: "absolute", top: 0 },
});
