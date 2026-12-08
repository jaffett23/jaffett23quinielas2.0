import { BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque/800ExtraBold";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Arranque } from "@/marca/Arranque";
import { ProveedorSesion, useSesion } from "@/sesion/Sesion";
import { useActualizaciones } from "@/ui/actualizaciones";
// La tarea de Android que redibuja la notificación fija se define al cargar, también sin pantalla.
import "@/fuera/tarea";

export default function Raiz() {
  const [consultas] = useState(() => new QueryClient());
  useActualizaciones();
  const [fuentes] = useFonts({ BricolageGrotesque_800ExtraBold, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold });
  // Sin fuentes todavía no se pinta ninguna pantalla, pero sí la capa del arranque (es un
  // dibujo, no texto): la imagen del sistema se queda hasta que esa capa está encima.
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={consultas}>
          <ProveedorSesion>
            <StatusBar style="dark" />
            {fuentes ? <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: "#FFFFFF" } }} /> : null}
            <Relevo fuentes={fuentes} />
          </ProveedorSesion>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Adónde va el arranque: al Inicio con sesión; a la pantalla de entrar (o a completar el perfil) sin ella. */
function Relevo({ fuentes }: { fuentes: boolean }) {
  const { estado } = useSesion();
  return <Arranque destino={!fuentes || estado === "cargando" ? null : estado === "listo" ? "inicio" : "entrar"} />;
}
