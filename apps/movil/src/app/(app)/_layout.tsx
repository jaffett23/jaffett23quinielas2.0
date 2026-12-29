/** Las cinco pestañas. Solo entra quien tiene sesión y perfil. En la pantalla grande de la web
 *  la barra de abajo se vuelve un riel a la izquierda (ui/pantalla.ts). */
import { Redirect, Tabs, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { AvisosProvider } from "@/avisos/Avisos";
import { Fuera } from "@/fuera/Fuera";
import { Ceremonia } from "@/campeones/Ceremonia";
import { TiendaDelTelefono } from "@/coin/tienda";
import { tomarPendiente } from "@/grupos/enlace";
import { PersonaProvider } from "@/persona/Persona";
import { Entrada } from "@/ritmo/Entrada";
import { useSesion } from "@/sesion/Sesion";
import { TerminosNuevos } from "@/sesion/TerminosNuevos";
import { useVisita } from "@/sesion/visita";
import { color } from "@/tema";
import { BarraLateral } from "@/ui/BarraLateral";
import { ConBarra } from "@/ui/ConBarra";
import { useFuncion } from "@/ui/funciones";
import { useEscritorio } from "@/ui/pantalla";

export const unstable_settings = { initialRouteName: "index" };

export default function Pestanas() {
  const { estado, perfil } = useSesion();
  const coinActiva = useFuncion("coin").activa;
  const escritorio = useEscritorio();
  useVisita(estado !== "cargando" && estado !== "sin_sesion" && estado !== "sin_perfil");
  if (estado === "cargando") return <View style={{ flex: 1, backgroundColor: color.fondo }} />;
  if (estado === "sin_sesion") return <Redirect href="/acceso" />;
  if (estado === "sin_perfil") return <Redirect href="/completar" />;

  return (
    <AvisosProvider>
    <PersonaProvider>
    <ConBarra>{(barra) => (
    <Tabs
      tabBar={(props) => (escritorio ? <BarraLateral {...props} /> : barra(enMinijuego(props) ? null : props))}
      screenOptions={{ headerShown: false, tabBarPosition: escritorio ? "left" : "bottom", sceneStyle: { backgroundColor: color.fondo } }}
    >
      <Tabs.Screen name="vivo" />
      <Tabs.Screen name="grupos" />
      <Tabs.Screen name="index" />
      <Tabs.Screen name="pronos" />
      <Tabs.Screen name="yo" />
      <Tabs.Screen name="liga/[clave]" />
      <Tabs.Screen name="uep/[clave]" />
      <Tabs.Screen name="fantasy/[clave]" />
      <Tabs.Screen name="simulador/nfl" />
      <Tabs.Screen name="simulador/champions" />
      <Tabs.Screen name="simulador/liga-mx" />
      <Tabs.Screen name="juegos/ultimo-hilo" />
      <Tabs.Screen name="grupo/[id]" />
    </Tabs>
    )}</ConBarra>
    <Entrada />
    <Ceremonia />
    <TerminosNuevos />
    <GrupoPendiente />
    <Fuera />
    {coinActiva && perfil ? <TiendaDelTelefono cuenta={perfil.id} /> : null}
    </PersonaProvider>
    </AvisosProvider>
  );
}

/** Un minijuego usa toda la pantalla: sin la barra de abajo, un toque de más no te saca de la partida. */
const enMinijuego = ({ state }: { state: { index: number; routes: { name: string }[] } }) => !!state.routes[state.index]?.name.startsWith("juegos/");

/** El enlace de un grupo que llegó sin sesión (app/g/[codigo].tsx): al entrar, la hoja ya llena. */
function GrupoPendiente() {
  const router = useRouter();
  useEffect(() => {
    void tomarPendiente().then((codigo) => { if (codigo) router.navigate({ pathname: "/grupos", params: { codigo } }); });
  }, [router]);
  return null;
}
