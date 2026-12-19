/**
 * Adonde caen el enlace de un grupo y el esquema (docs/etapa-6/76). No pinta nada: con sesión va
 * a Grupos con la hoja de entrar ya llena; sin ella guarda el código y manda a entrar. El layout
 * de las pestañas lo recoge al volver (grupos/enlace.ts).
 */
import { codigoDeGrupo } from "@jaffett23/reglas";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { guardarPendiente } from "@/grupos/enlace";
import { useSesion } from "@/sesion/Sesion";
import { color } from "@/tema";

export default function EnlaceDeGrupo() {
  const router = useRouter();
  const { codigo: crudo } = useLocalSearchParams<{ codigo: string }>();
  const codigo = codigoDeGrupo(crudo);
  const { estado } = useSesion();

  useEffect(() => {
    if (estado === "cargando") return;
    if (estado === "listo") {
      router.replace(codigo ? { pathname: "/grupos", params: { codigo } } : "/grupos");
      return;
    }
    // Primero se guarda y luego se sale: el layout de las pestañas lo busca al montarse.
    void (codigo ? guardarPendiente(codigo) : Promise.resolve()).then(() => router.replace(estado === "sin_perfil" ? "/completar" : "/acceso"));
  }, [estado, codigo, router]);

  return <View style={{ flex: 1, backgroundColor: color.fondo }} testID="enlace-grupo" />;
}
