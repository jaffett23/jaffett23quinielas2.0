/**
 * El riel de la pantalla grande (solo web, desde 900 de ancho): la marca, las cinco secciones
 * escritas, los avisos y la invitación a llevarse la app. Son las mismas cinco pestañas que la
 * barra de abajo, con sus mismos iconos y sus mismas cuentas; lo activo se pinta de azul.
 */
import type { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { usePendientesSociales } from "@/amigos/datos";
import { Campana } from "@/avisos/Avisos";
import { useMinijuegos } from "@/juegos/abierto";
import { VEINTITRES_MARCO, VEINTITRES_PROPORCION, VEINTITRES_TRAZO } from "@/marca/veintitres";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { IconoPestana, type RutaPestana } from "./BarraInferior";
import { Vidrio } from "./Vidrio";

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** Aquí Inicio va primero: en una lista se lee de arriba abajo, no desde el centro. */
const ORDEN: RutaPestana[] = ["index", "vivo", "grupos", "pronos", "yo"];
const ROTULO: Record<RutaPestana, string> = { vivo: t.nav.vivo, grupos: t.nav.grupos, index: t.nav.home, pronos: t.nav.pronos, yo: t.nav.yo };
const TIENDAS = { apple: "https://apps.apple.com/mx/app/jaffett23-quinielas/id6808300755", google: "https://play.google.com/store/apps/details?id=com.jaffett23.app" } as const;

function Sello({ lado }: { lado: number }) {
  const ancho = lado * 0.7;
  return (
    <View style={[e.sello, { width: lado, height: lado, borderRadius: lado / 2 }]}>
      <Svg width={ancho} height={ancho / VEINTITRES_PROPORCION} viewBox={VEINTITRES_MARCO}><Path d={VEINTITRES_TRAZO} fill="#fff" /></Svg>
    </View>
  );
}

export function BarraLateral({ state, navigateToTab }: BottomTabBarProps) {
  const juegos = useMinijuegos().activa;
  const nombre = state.routes[state.index]?.name ?? "";
  // Dentro de un grupo sigue encendida Grupos; en un minijuego, Juegos; dentro de una liga o de Último en pie, Inicio.
  const activa: RutaPestana = nombre.startsWith("grupo/") ? "grupos" : nombre.startsWith("juegos/") ? "pronos" : (ORDEN as string[]).includes(nombre) ? (nombre as RutaPestana) : "index";
  const sociales = usePendientesSociales().data;
  const cuenta: Partial<Record<RutaPestana, number>> = { yo: sociales?.solicitudes ?? 0, grupos: sociales?.invitaciones ?? 0 };
  const ir = (ruta: RutaPestana) => {
    const destino = state.routes.find((r: { name: string }) => r.name === ruta);
    if (destino) navigateToTab(destino.key);
  };

  return (
    <View style={e.riel} accessibilityRole="tablist">
      <View style={e.marca}><Sello lado={34} /><Text style={e.marcaTexto}>Jaffett23</Text></View>
      <View style={e.lista}>
        {ORDEN.map((ruta) => {
          const on = activa === ruta;
          return (
            <Pressable key={ruta} onPress={() => ir(ruta)} style={({ hovered }: { hovered?: boolean }) => [e.fila, on && e.filaActiva, !on && hovered && e.filaSobre]} accessibilityRole="tab" accessibilityState={{ selected: on }} testID={`riel-${ruta}`}>
              <View style={e.icono}>{ruta === "index" ? <Sello lado={24} /> : <IconoPestana ruta={juegos && ruta === "pronos" ? "juegos" : ruta} activo={on} />}</View>
              <Text style={[e.rotulo, on && e.rotuloActivo]}>{juegos && ruta === "pronos" ? t.nav.juegos : ROTULO[ruta]}</Text>
              {(cuenta[ruta] ?? 0) > 0 ? <View style={e.globo}><Text style={e.globoTexto}>{cuenta[ruta]}</Text></View> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={e.pie}>
        <Campana enRiel />
        <Vidrio style={e.descarga}>
          <Text style={e.descargaTitulo}>{t.web.llevala}</Text>
          <Text style={e.descargaNota}>{t.web.llevalaNota}</Text>
          <View style={e.tiendas}>
            <Pressable onPress={() => void Linking.openURL(TIENDAS.apple)} style={e.tienda} accessibilityRole="link" testID="riel-app-store"><Text style={e.tiendaTexto}>{t.web.appStore}</Text></Pressable>
            <Pressable onPress={() => void Linking.openURL(TIENDAS.google)} style={e.tienda} accessibilityRole="link" testID="riel-google-play"><Text style={e.tiendaTexto}>{t.web.googlePlay}</Text></Pressable>
          </View>
        </Vidrio>
      </View>
    </View>
  );
}

export const ANCHO_RIEL = 248;

const e = StyleSheet.create({
  riel: { width: ANCHO_RIEL, height: "100%", paddingHorizontal: 16, paddingTop: 26, paddingBottom: 20, borderRightWidth: 1, borderRightColor: color.linea, backgroundColor: color.fondo },
  marca: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, marginBottom: 26 },
  marcaTexto: { fontFamily: fuente.titulo, fontSize: 21, color: color.tinta, letterSpacing: -0.4 },
  sello: { backgroundColor: color.magenta, alignItems: "center", justifyContent: "center" },
  lista: { gap: 4 },
  fila: { flexDirection: "row", alignItems: "center", gap: 12, height: 46, paddingHorizontal: 12, borderRadius: radio.boton },
  filaActiva: { backgroundColor: "rgba(31, 134, 234, 0.10)" },
  filaSobre: { backgroundColor: "rgba(20, 10, 40, 0.045)" },
  icono: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  rotulo: { flex: 1, fontFamily: fuente.textoFuerte, fontSize: 15, color: color.tinta2 },
  rotuloActivo: { color: color.azul },
  globo: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: color.magenta, alignItems: "center", justifyContent: "center" },
  globoTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: "#fff" },
  pie: { marginTop: "auto", gap: 12 },
  descarga: { borderRadius: radio.tarjeta, padding: 16, gap: 4, borderColor: color.linea },
  descargaTitulo: { fontFamily: fuente.titulo, fontSize: 16, color: color.tinta },
  descargaNota: { fontFamily: fuente.texto, fontSize: 12.5, lineHeight: 17, color: color.tinta2 },
  tiendas: { flexDirection: "row", gap: 8, marginTop: 10 },
  tienda: { flex: 1, height: 34, borderRadius: radio.pildora, backgroundColor: color.tinta, alignItems: "center", justifyContent: "center" },
  tiendaTexto: { fontFamily: fuente.textoFuerte, fontSize: 12, color: "#fff" },
});
