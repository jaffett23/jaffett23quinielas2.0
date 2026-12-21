/**
 * El aviso de la prueba de Android en la app web (marketing, docs/etapa-6/74, variante A «Franja en
 * Inicio», validada el 21 de diciembre de 2026). Una franja oscura arriba de tus ligas y, al tocarla,
 * la hoja de tres pasos: deja tu Gmail → (Braulio te agrega a la lista de Play) → acepta la prueba →
 * instala. Quién la ve y en qué paso va lo decide `@jaffett23/reglas` (aviso-android.ts); lo que se
 * guarda, la 080 (`aviso_android`, `pedir_prueba_android`). Solo en la web: la app instalada nunca
 * lo pide, así que ni siquiera consulta.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import { type AvisoAndroidBase, correoDePrueba, esTelefonoAndroid, franjaAndroidVisible, gmailSugerido, pasoAvisoAndroid } from "@jaffett23/reglas";
import { supabase } from "@/datos";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Campo } from "@/ui/Campo";

const PRUEBA = "https://play.google.com/apps/testing/com.jaffett23.app";
const FICHA = "https://play.google.com/store/apps/details?id=com.jaffett23.app";
const LLAVE = { cerrada: "aviso_android_cerrada", aceptada: "aviso_android_aceptada", terminada: "aviso_android_terminada" } as const;

const agente = () => (Platform.OS === "web" && typeof navigator !== "undefined" ? navigator.userAgent : "");
const leerNumero = async (k: string) => { const v = await AsyncStorage.getItem(k).catch(() => null); return v ? Number(v) : null; };

function useAvisoAndroid(activo: boolean) {
  return useQuery({
    queryKey: ["aviso_android"],
    enabled: activo,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<AvisoAndroidBase> => {
      const { data, error } = await supabase.rpc("aviso_android");
      if (error) throw error;
      return data as AvisoAndroidBase;
    },
  });
}

export function AvisoAndroid() {
  const enAndroid = Platform.OS === "web" && esTelefonoAndroid(agente());
  const aviso = useAvisoAndroid(enAndroid);
  const [marcas, setMarcas] = useState<{ cerrada: number | null; aceptada: number | null; terminada: number | null } | null>(null);
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    if (!enAndroid) return;
    void Promise.all([leerNumero(LLAVE.cerrada), leerNumero(LLAVE.aceptada), leerNumero(LLAVE.terminada)])
      .then(([cerrada, aceptada, terminada]) => setMarcas({ cerrada, aceptada, terminada }));
  }, [enAndroid]);

  if (!enAndroid || !marcas || !aviso.data) return null;
  const visible = franjaAndroidVisible({ web: true, agente: agente(), base: aviso.data, cerradaEn: marcas.cerrada, terminadaEn: marcas.terminada, ahora: Date.now() });
  if (!visible) return null;
  const paso = pasoAvisoAndroid(aviso.data);
  const tienda = paso === "tienda";

  const marcar = (k: keyof typeof LLAVE) => {
    const ahora = Date.now();
    void AsyncStorage.setItem(LLAVE[k], String(ahora)).catch(() => {});
    setMarcas((m) => (m ? { ...m, [k]: ahora } : m));
  };
  const sub = tienda ? t.android.tiendaSub : paso === "en_lista" ? t.android.subEnLista : paso === "aceptar" ? t.android.subAceptar : t.android.sub;

  return (
    <>
      <View style={e.franja} testID="aviso-android">
        <View style={e.icono}>
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color.limaTinta} strokeWidth={2.2} strokeLinecap="round">
            <Rect x={6.5} y={2.5} width={11} height={19} rx={2.5} />
            <Path d="M10.5 18.5h3" />
          </Svg>
        </View>
        <Pressable style={e.textos} onPress={() => setAbierta(true)} accessibilityRole="button">
          <Text style={e.titulo} numberOfLines={1}>{tienda ? t.android.tiendaTitulo : t.android.titulo}</Text>
          <Text style={e.sub} numberOfLines={2}>{sub}</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [e.ir, pressed && e.hundido]} onPress={() => (tienda ? void Linking.openURL(FICHA) : setAbierta(true))} accessibilityRole="button">
          <Text style={e.irTexto}>{tienda ? t.android.instalar : paso === "gmail" ? t.android.unirme : t.android.seguir}</Text>
        </Pressable>
        <Pressable style={e.x} onPress={() => marcar("cerrada")} hitSlop={10} accessibilityRole="button" accessibilityLabel={t.android.cerrar}>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={2.6} strokeLinecap="round"><Path d="M6 6l12 12M18 6L6 18" /></Svg>
        </Pressable>
      </View>
      {tienda ? null : (
        <HojaPasos abierta={abierta} cerrar={() => setAbierta(false)} base={aviso.data} aceptada={marcas.aceptada !== null}
          alAceptar={() => { marcar("aceptada"); void Linking.openURL(PRUEBA); }}
          alInstalar={() => { marcar("terminada"); setAbierta(false); void Linking.openURL(FICHA); }} />
      )}
    </>
  );
}

function HojaPasos({ abierta, cerrar, base, aceptada, alAceptar, alInstalar }: {
  abierta: boolean; cerrar: () => void; base: AvisoAndroidBase; aceptada: boolean; alAceptar: () => void; alInstalar: () => void;
}) {
  const margen = useSafeAreaInsets();
  const { sesion } = useSesion();
  const consultas = useQueryClient();
  const [correo, setCorreo] = useState(() => base.correo ?? gmailSugerido(sesion?.user.email));
  const [error, setError] = useState<string | null>(null);
  const paso = pasoAvisoAndroid(base);
  const pedir = useMutation({
    mutationFn: async (c: string) => {
      const { data, error: e } = await supabase.rpc("pedir_prueba_android", { p_correo: c });
      if (e) throw e;
      return data as AvisoAndroidBase;
    },
    onSuccess: (d) => { setError(null); consultas.setQueryData(["aviso_android"], d); },
    onError: (e: { message?: string }) => setError(e.message?.includes("tope_cambios") ? t.android.topeCambios : e.message?.includes("correo_invalido") ? t.android.correoInvalido : t.aviso.algoFallo),
  });
  const enviar = () => {
    if (!correoDePrueba(correo)) { setError(t.android.correoInvalido); return; }
    pedir.mutate(correo.trim().toLowerCase());
  };
  const pidio = paso === "en_lista" || paso === "aceptar";

  return (
    <Modal visible={abierta} transparent animationType="fade" onRequestClose={cerrar}>
      <Pressable style={e.cortina} onPress={cerrar} accessibilityLabel={t.android.cerrar} />
      <View style={[e.hoja, { marginBottom: 12 + margen.bottom }]}>
        <View style={e.asa} />
        <Text style={e.hojaTitulo}>{t.android.titulo}</Text>

        <Paso n={1} hecho={pidio} titulo={t.android.paso1} nota={pidio ? (base.correo ?? "") : t.android.paso1Nota}
          accion={pidio ? <Text style={e.chip}>{t.android.enLista}</Text> : <Mini texto={t.android.pedir} alPulsar={enviar} ocupado={pedir.isPending} />}>
          {pidio ? null : (
            <View style={e.campo}>
              <Campo value={correo} onChangeText={(v) => { setCorreo(v); setError(null); }} placeholder={t.android.correo} keyboardType="email-address" autoComplete="email" inputMode="email" onSubmitEditing={enviar} error={!!error} />
              {error ? <Text style={e.error} accessibilityLiveRegion="polite">{error}</Text> : null}
            </View>
          )}
        </Paso>
        <Paso n={2} hecho={aceptada} apagado={paso !== "aceptar"} titulo={t.android.paso2} nota={t.android.paso2Nota}
          accion={<Mini texto={t.android.abrir} alPulsar={alAceptar} deshabilitado={paso !== "aceptar"} />} />
        <Paso n={3} apagado={paso !== "aceptar"} titulo={t.android.paso3} nota={t.android.paso3Nota}
          accion={<Mini texto={t.android.instalar} alPulsar={alInstalar} deshabilitado={paso !== "aceptar"} />} />
      </View>
    </Modal>
  );
}

function Paso({ n, titulo, nota, accion, hecho, apagado, children }: {
  n: number; titulo: string; nota: string; accion: React.ReactNode; hecho?: boolean; apagado?: boolean; children?: React.ReactNode;
}) {
  return (
    <View style={[e.paso, n > 1 && e.pasoLinea, apagado && e.apagado]}>
      <View style={e.pasoFila}>
        <View style={[e.numero, hecho && e.numeroHecho]}>
          {hecho ? (
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
          ) : <Text style={e.numeroTexto}>{n}</Text>}
        </View>
        <View style={e.pasoTextos}>
          <Text style={e.pasoTitulo}>{titulo}</Text>
          <Text style={e.pasoNota} numberOfLines={2}>{nota}</Text>
        </View>
        {accion}
      </View>
      {children}
    </View>
  );
}

function Mini({ texto, alPulsar, deshabilitado, ocupado }: { texto: string; alPulsar: () => void; deshabilitado?: boolean; ocupado?: boolean }) {
  return (
    <Pressable onPress={alPulsar} disabled={deshabilitado || ocupado} accessibilityRole="button" accessibilityState={{ disabled: !!deshabilitado, busy: !!ocupado }}
      style={({ pressed }) => [e.mini, pressed && e.hundido, ocupado && e.apagado]}>
      <Text style={e.miniTexto}>{texto}</Text>
    </Pressable>
  );
}

const e = StyleSheet.create({
  franja: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingLeft: 14, paddingRight: 10, borderRadius: 22, backgroundColor: color.tinta },
  icono: { width: 38, height: 38, borderRadius: 12, backgroundColor: color.lima, alignItems: "center", justifyContent: "center" },
  textos: { flex: 1, minWidth: 0 },
  titulo: { fontFamily: fuente.titulo, fontSize: 15, lineHeight: 18, color: "#fff" },
  sub: { fontFamily: fuente.texto, fontSize: 12.5, color: "rgba(255,255,255,0.72)", marginTop: 2 },
  ir: { backgroundColor: color.magenta, paddingVertical: 10, paddingHorizontal: 13, borderRadius: radio.boton },
  irTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: "#fff" },
  hundido: { transform: [{ scale: 0.96 }] },
  x: { width: 22, height: 26, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  cortina: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(12,11,18,0.3)" },
  hoja: { position: "absolute", left: 12, right: 12, bottom: 0, maxWidth: 520, alignSelf: "center", paddingTop: 10, paddingHorizontal: 20, paddingBottom: 18, borderRadius: 28, backgroundColor: "#fff", shadowColor: "#1E0A32", shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 12 },
  asa: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: color.velo, marginBottom: 14 },
  hojaTitulo: { fontFamily: fuente.titulo, fontSize: 25, lineHeight: 27, letterSpacing: -0.5, color: color.tinta, marginBottom: 8 },
  paso: { paddingVertical: 11, gap: 10 },
  pasoLinea: { borderTopWidth: 1, borderTopColor: color.linea },
  apagado: { opacity: 0.45 },
  pasoFila: { flexDirection: "row", alignItems: "center", gap: 12 },
  numero: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: color.velo },
  numeroHecho: { backgroundColor: color.verde },
  numeroTexto: { fontFamily: fuente.titulo, fontSize: 15, color: color.tinta },
  pasoTextos: { flex: 1, minWidth: 0 },
  pasoTitulo: { fontFamily: fuente.textoFuerte, fontSize: 14.5, color: color.tinta },
  pasoNota: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, marginTop: 2 },
  mini: { paddingVertical: 8, paddingHorizontal: 11, borderRadius: 12, backgroundColor: color.tinta },
  miniTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: "#fff" },
  chip: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta2, backgroundColor: color.velo, paddingVertical: 8, paddingHorizontal: 11, borderRadius: 12, overflow: "hidden" },
  campo: { gap: 6, marginLeft: 42 },
  error: { fontFamily: fuente.textoMedio, fontSize: 12.5, color: color.rojoTinta },
});
