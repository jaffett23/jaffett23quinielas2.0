/**
 * Qué versión corre en este teléfono, y buscar una actualización a mano (pedido el 2 de
 * diciembre de 2026, cuando una actualización por OTA no se veía y no había cómo saber por qué).
 *   · El chip: el canal y la actualización que corre («preview · act. 01a238a8»), o «integrada»
 *     si es la que vino con la compilación.
 *   · Si la última actualización falló al arrancar, expo-updates volvió a la integrada y lo dice
 *     (`isEmergencyLaunch`): se enseña el motivo.
 *   · «Buscar actualización»: pregunta, la baja y ofrece reiniciar para aplicarla ya.
 *   · «Enviar diagnóstico»: el registro de expo-updates de las últimas 24 h, a la base, para
 *     leerlo desde el panel.
 * En la web y en desarrollo no hay actualizaciones: el chip dice «desarrollo».
 */
import * as Updates from "expo-updates";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { supabase } from "@/datos";
import { color, fuente, radio } from "@/tema";
import { localeApp, t } from "@/textos";
import { Vidrio } from "./Vidrio";
import { diagnosticoFuera, probarTarjetas } from "@/fuera/registro";

type Estado = { tipo: "nada" } | { tipo: "buscando" } | { tipo: "al_dia" } | { tipo: "lista" } | { tipo: "error"; texto: string } | { tipo: "enviado" };

const activas = Platform.OS !== "web" && !__DEV__ && Updates.isEnabled;

export function VersionApp({ admin = false }: { admin?: boolean }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "nada" });
  const id = Updates.updateId;
  const chip = !activas ? t.yo.version.desarrollo
    : `${Updates.channel ?? "—"} · ${Updates.isEmbeddedLaunch || !id ? t.yo.version.integrada : `${t.yo.version.act} ${id.slice(0, 8)}`}`;
  const fecha = Updates.createdAt ? Updates.createdAt.toLocaleString(localeApp, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;

  const buscar = async () => {
    setEstado({ tipo: "buscando" });
    try {
      const hay = await Updates.checkForUpdateAsync();
      if (!hay.isAvailable) return setEstado({ tipo: "al_dia" });
      await Updates.fetchUpdateAsync();
      setEstado({ tipo: "lista" });
    } catch (e) { setEstado({ tipo: "error", texto: e instanceof Error ? e.message : String(e) }); }
  };

  const enviar = async () => {
    setEstado({ tipo: "buscando" });
    try {
      const registro = activas ? await Updates.readLogEntriesAsync(24 * 3_600_000) : [];
      const fuera = await diagnosticoFuera().catch((e: unknown) => ({ error: String(e) }));
      // Quien administra abre además las tarjetas de prueba de la pantalla de bloqueo (26 dic 2026).
      const pruebas = admin ? await probarTarjetas().catch((e: unknown) => ({ error: String(e) })) : undefined;
      const { error } = await supabase.rpc("enviar_diagnostico", { p_datos: {
        plataforma: Platform.OS, canal: Updates.channel, runtime: Updates.runtimeVersion, actualizacion: id, integrada: Updates.isEmbeddedLaunch,
        emergencia: Updates.isEmergencyLaunch, motivo: Updates.emergencyLaunchReason, creada: Updates.createdAt?.toISOString() ?? null,
        fuera, pruebas, registro: registro.slice(-120).map((r) => ({ t: r.timestamp, nivel: r.level, codigo: r.code, msj: String(r.message).slice(0, 400), act: r.updateId ?? null })),
      } });
      if (error) throw error;
      setEstado({ tipo: "enviado" });
    } catch (e) { setEstado({ tipo: "error", texto: e instanceof Error ? e.message : String(e) }); }
  };

  return (
    <View testID="yo-version"><Vidrio style={e.caja}>
      <View style={e.fila}>
        <View style={e.chip}><Text style={e.chipTexto} numberOfLines={1}>{chip}</Text></View>
        {fecha && activas && !Updates.isEmbeddedLaunch ? <Text style={e.tenue}>{fecha}</Text> : null}
      </View>
      {activas && Updates.isEmergencyLaunch ? (
        <Text style={e.error}>{t.yo.version.fallo} {Updates.emergencyLaunchReason ?? ""}</Text>
      ) : null}
      {estado.tipo === "al_dia" ? <Text style={e.tenue}>{t.yo.version.alDia}</Text> : null}
      {estado.tipo === "enviado" ? <Text style={e.tenue}>{t.yo.version.enviado}</Text> : null}
      {estado.tipo === "error" ? <Text style={e.error}>{estado.texto}</Text> : null}
      {activas ? (
        <View style={e.fila}>
          {estado.tipo === "buscando" ? <ActivityIndicator color={color.magenta} /> : estado.tipo === "lista" ? (
            <Pressable onPress={() => void Updates.reloadAsync()} style={[e.boton, e.botonLima]} accessibilityRole="button" testID="version-aplicar">
              <Text style={e.botonTextoLima}>{t.yo.version.aplicar}</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => void buscar()} style={e.boton} accessibilityRole="button" testID="version-buscar"><Text style={e.botonTexto}>{t.yo.version.buscar}</Text></Pressable>
          )}
          <Pressable onPress={() => void enviar()} style={e.boton} accessibilityRole="button" testID="version-enviar"><Text style={e.botonTexto}>{t.yo.version.enviar}</Text></Pressable>
        </View>
      ) : null}
    </Vidrio></View>
  );
}

const e = StyleSheet.create({
  caja: { padding: 12, gap: 8, borderRadius: radio.tarjeta },
  fila: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radio.pildora, backgroundColor: "#2B4FD8" },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: "#fff", fontVariant: ["tabular-nums"] },
  tenue: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.rojoTinta },
  boton: { paddingHorizontal: 12, height: 32, borderRadius: radio.pildora, backgroundColor: color.velo, justifyContent: "center" },
  botonTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  botonLima: { backgroundColor: color.lima },
  botonTextoLima: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.limaTinta },
});
