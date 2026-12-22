/**
 * Las notificaciones dentro de la app (variante B, decidida el 1 de diciembre de 2026).
 *   AvisosProvider → monta la hoja del permiso, engancha el teléfono al abrir y
 *                    lleva a su pantalla al tocar una notificación.
 *   useOfrecerPush → tras guardar un marcador: si la base dice que toca y el
 *                    sistema no ha preguntado, sube la hoja propia.
 *   Al abrir       → la primera vez que se entra en ESTE teléfono (decidido por Braulio el
 *                    18 de diciembre de 2026, docs/etapa-6/77), la misma hoja sale sola en Inicio.
 *                    Una vez por teléfono; con «Ahora no» todo sigue como antes.
 *   useInsistirAvisos → quien llega y dijo que no: una vez más, al llenar su primera jornada y
 *                    mientras espera su partido (22 dic 2026). Si lo negó en el sistema, a ajustes.
 *   Campana        → el número de avisos sin leer y la bandeja de 30 días.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { usePathname, useRouter } from "expo-router";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { usePendientesSociales } from "@/amigos/datos";
import { Hoja } from "@/grupos/Piezas";
import { contarPaso } from "@/ritmo/contar";
import { color, fuente, radio } from "@/tema";
import { localeApp, t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Vidrio } from "@/ui/Vidrio";
import { type Aviso, pushOfrecer, pushPosponer, useLeerAvisos, useMisAvisos } from "./datos";
import { engancharSiHayPermiso, errorDeAlta, pedirPermiso, permiso } from "./push";

const LLAVE_AL_ABRIR = "avisos-ofrecidos-al-abrir";
const LLAVE_JORNADA = "avisos-ofrecidos-jornada";
type PrimerPartido = { local: string; visitante: string };
const InsistirCtx = createContext<(p: PrimerPartido) => void>(() => {});
export const useInsistirAvisos = () => useContext(InsistirCtx);
const OfrecerCtx = createContext<() => void>(() => {});
export const useOfrecerPush = () => useContext(OfrecerCtx);

function irA(router: ReturnType<typeof useRouter>, destino: string | null | undefined) {
  if (destino && destino.startsWith("/")) router.navigate(destino as never);
}

export function AvisosProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [hoja, setHoja] = useState(false);
  // La hoja sale al abrir, tras guardar un marcador o con la jornada llena (`primero`).
  const [alAbrir, setAlAbrir] = useState(false);
  const [primero, setPrimero] = useState<(PrimerPartido & { negado: boolean }) | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const ultima = Platform.OS === "web" ? null : Notifications.useLastNotificationResponse();

  useEffect(() => { void engancharSiHayPermiso().catch(() => {}); }, []);
  // La primera vez en este teléfono, en Inicio y sin otra hoja encima (el enlace de un grupo
  // abre Grupos con la suya): espera a que se vaya el arranque y pregunta con la hoja propia.
  const ruta = usePathname();
  const enInicio = ruta === "/";
  useEffect(() => {
    if (!enInicio) return;
    let vivo = true;
    const reloj = setTimeout(() => {
      void (async () => {
        if ((await AsyncStorage.getItem(LLAVE_AL_ABRIR).catch(() => "1")) || !vivo) return;
        if ((await permiso()) !== "sin_preguntar") { await AsyncStorage.setItem(LLAVE_AL_ABRIR, "1").catch(() => {}); return; }
        if (!vivo) return;
        await AsyncStorage.setItem(LLAVE_AL_ABRIR, "1").catch(() => {});
        setAlAbrir(true); setHoja(true);
      })();
    }, 1600);
    return () => { vivo = false; clearTimeout(reloj); };
  }, [enInicio]);
  // Tocar una notificación abre su pantalla, también con la app cerrada.
  useEffect(() => {
    const destino = ultima?.notification.request.content.data?.destino;
    if (typeof destino === "string") { irA(router, destino); void Notifications.clearLastNotificationResponseAsync(); }
  }, [ultima, router]);

  const ofrecer = useCallback(() => {
    void (async () => {
      if ((await permiso()) !== "sin_preguntar") return;
      if (await pushOfrecer().catch(() => false)) setHoja(true);
    })();
  }, []);

  const insistir = useCallback((p: PrimerPartido) => {
    void (async () => {
      // Primero la de al abrir: en el mismo rato no salen las dos.
      if (!(await AsyncStorage.getItem(LLAVE_AL_ABRIR)) || (await AsyncStorage.getItem(LLAVE_JORNADA))) return;
      const x = await permiso();
      if (x !== "sin_preguntar" && x !== "negado") return;
      await AsyncStorage.setItem(LLAVE_JORNADA, "1");
      setPrimero({ ...p, negado: x === "negado" }); setHoja(true);
    })().catch(() => {});
  }, []);
  const contar = (si: boolean) => { if (primero) contarPaso(si ? "avisos_jornada_si" : "avisos_jornada_no"); else if (alAbrir) contarPaso(si ? "avisos_abrir_si" : "avisos_abrir_no"); };

  const activar = async () => {
    if (primero?.negado) { contar(true); setHoja(false); void Linking.openSettings(); return; }
    setOcupado(true);
    // Si falla el alta, el motivo queda en Yo › Ajustes (errorDeAlta); la bandeja sigue sirviendo.
    let dado = false;
    try { dado = (await pedirPermiso()) === "concedido"; } catch { dado = true; /* dio permiso y falló el alta: anotado en push.ts */ }
    contar(dado);
    setOcupado(false); setHoja(false);
  };
  const ahoraNo = () => { contar(false); setHoja(false); void pushPosponer().catch(() => {}); };

  return (
    <OfrecerCtx.Provider value={ofrecer}>
    <InsistirCtx.Provider value={insistir}>
      {children}
      <Hoja visible={hoja} alCerrar={ahoraNo} testID="hoja-permiso">
        {primero ? (
          <>
            <Text style={e.titulo}>{t.ritmo.avisoTitulo}</Text>
            <Text style={e.nota}>{t.ritmo.avisoNota.replace("{local}", primero.local).replace("{visitante}", primero.visitante)}</Text>
          </>
        ) : (
          <>
            <Text style={e.titulo}>{t.avisos.permisoTitulo}</Text>
            <Text style={e.nota}>{t.avisos.permisoNota}</Text>
            <View style={e.lista}>
              {t.avisos.permisoLista.map((x) => <View key={x} style={e.punto}><View style={e.bala} /><Text style={e.puntoTexto}>{x}</Text></View>)}
            </View>
          </>
        )}
        <Text style={e.tenue}>{t.avisos.permisoTope}</Text>
        <View style={e.renglon}>
          <View style={e.mitad}><Boton papel="claro" texto={t.avisos.ahoraNo} alPulsar={ahoraNo} testID="permiso-ahora-no" /></View>
          <View style={e.mitad}><Boton texto={primero?.negado ? t.ritmo.abrirAjustes : t.avisos.activar} ocupado={ocupado} alPulsar={() => void activar()} testID="permiso-activar" /></View>
        </View>
      </Hoja>
    </InsistirCtx.Provider>
    </OfrecerCtx.Provider>
  );
}

const hora = (iso: string) => {
  const d = new Date(iso), hoy = new Date();
  const mismoDia = d.toDateString() === hoy.toDateString();
  return mismoDia ? d.toLocaleTimeString(localeApp, { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString(localeApp, { day: "numeric", month: "short" });
};

function Fila({ a, alTocar }: { a: Aviso; alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} style={[e.aviso, !a.leido && e.avisoNuevo]} accessibilityRole="button" accessibilityLabel={`${a.titulo}. ${a.cuerpo}`} testID={`aviso-${a.id}`}>
      {!a.leido ? <View style={e.sinLeer} accessibilityLabel={t.avisos.sinLeer} /> : <View style={e.leido} />}
      <View style={e.medio}>
        <View style={e.cabeza}><Text style={e.avisoTitulo} numberOfLines={1}>{a.titulo}</Text><Text style={e.tenue}>{hora(a.fecha)}</Text></View>
        <Text style={e.avisoCuerpo}>{a.cuerpo}</Text>
        {a.sono ? null : <Text style={e.noSono}>{t.avisos.porQue[a.estado as keyof typeof t.avisos.porQue] ?? t.avisos.porQue.pendiente}</Text>}
      </View>
    </Pressable>
  );
}

/** `enRiel`: en la pantalla grande es un renglón del riel —icono, «Avisos» y la cuenta— y no un botón suelto. */
export function Campana({ enRiel = false }: { enRiel?: boolean } = {}) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(false);
  const sinLeer = usePendientesSociales().data?.avisos ?? 0;
  const lista = useMisAvisos(abierta);
  const leer = useLeerAvisos();
  const tocar = (a: Aviso) => { if (!a.leido) leer.mutate([a.id]); setAbierta(false); irA(router, a.destino); };
  return (
    <>
      <Pressable onPress={() => setAbierta(true)} style={enRiel ? e.rielFila : e.campana} hitSlop={6} accessibilityRole="button" accessibilityLabel={sinLeer ? `${t.avisos.titulo}: ${sinLeer} ${t.avisos.sinLeer}` : t.avisos.titulo} testID="campana">
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path d="M6 16.5V11a6 6 0 1112 0v5.5l1.6 1.7H4.4L6 16.5z" stroke={color.tinta} strokeWidth={1.8} strokeLinejoin="round" />
          <Path d="M10 20.3a2.1 2.1 0 004 0" stroke={color.tinta} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
        {enRiel ? <Text style={e.rielTexto}>{t.avisos.titulo}</Text> : null}
        {sinLeer > 0 ? <View style={enRiel ? e.globoRiel : e.globo}><Text style={e.globoTexto}>{sinLeer > 9 ? "9+" : sinLeer}</Text></View> : null}
      </Pressable>
      <Hoja visible={abierta} alCerrar={() => setAbierta(false)} testID="hoja-bandeja">
        <View style={e.cabeza}>
          <Text style={e.titulo}>{t.avisos.titulo}</Text>
          {sinLeer > 0 ? <Pressable onPress={() => leer.mutate(null)} hitSlop={8} accessibilityRole="button" testID="leer-todo"><Text style={e.enlace}>{t.avisos.leerTodo}</Text></Pressable> : null}
        </View>
        {(lista.data ?? []).length === 0 ? <Text style={e.nota}>{lista.isPending ? "" : t.avisos.vacio}</Text> : (
          <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 6 }}>
            {lista.data!.map((a) => <Fila key={a.id} a={a} alTocar={() => tocar(a)} />)}
          </ScrollView>
        )}
        <Text style={e.tenue}>{t.avisos.treintaDias}</Text>
      </Hoja>
    </>
  );
}

/** En Yo › Ajustes: qué pasa con el permiso de ESTE teléfono. */
export function EstadoPermiso() {
  const [p, setP] = useState<Awaited<ReturnType<typeof permiso>> | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [reintentando, setReintentando] = useState(false);
  // Con permiso, se vuelve a intentar el alta aquí mismo: si falla, se dice por qué.
  useEffect(() => {
    void permiso().then(async (x) => {
      setP(x);
      if (x === "concedido") await engancharSiHayPermiso().then(() => setFallo(null), () => setFallo(errorDeAlta()));
    });
  }, []);
  const reintentar = async () => {
    setReintentando(true);
    await engancharSiHayPermiso().then(() => setFallo(null), () => setFallo(errorDeAlta()));
    setReintentando(false);
  };
  if (p === "concedido" && fallo) return (
    <Vidrio style={e.estado}>
      <Text style={e.nota} testID="permiso-fallo">{t.avisos.falloAlta}</Text>
      <Text style={e.tenue} selectable>{fallo}</Text>
      <Boton papel="claro" texto={t.avisos.reintentar} ocupado={reintentando} alPulsar={() => void reintentar()} testID="permiso-reintentar" />
    </Vidrio>
  );
  if (!p || p === "concedido") return null;
  if (p === "no_disponible") return <Text style={[e.tenue, { paddingHorizontal: 6 }]}>{t.avisos.soloApp}</Text>;
  return (
    <Vidrio style={e.estado}>
      <Text style={e.nota}>{p === "negado" ? t.avisos.negado : t.avisos.apagadas}</Text>
      {p === "negado"
        ? <Boton papel="claro" texto={t.avisos.abrirAjustes} alPulsar={() => void import("react-native").then((m) => m.Linking.openSettings())} testID="permiso-ajustes" />
        : <Boton texto={t.avisos.activar} alPulsar={() => void pedirPermiso().then(setP)} testID="permiso-activar-yo" />}
    </Vidrio>
  );
}

const e = StyleSheet.create({
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3 },
  nota: { fontFamily: fuente.texto, fontSize: 13, lineHeight: 19, color: color.tinta2 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, lineHeight: 16, color: color.tinta2 },
  lista: { gap: 6 },
  punto: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  bala: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.magenta, marginTop: 7 },
  puntoTexto: { flex: 1, fontFamily: fuente.textoMedio, fontSize: 13.5, lineHeight: 19, color: color.tinta },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  mitad: { flex: 1, minWidth: 0 },
  campana: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.7)" },
  globo: { position: "absolute", top: 5, right: 4, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: color.magenta, alignItems: "center", justifyContent: "center" },
  globoTexto: { fontFamily: fuente.textoNegro, fontSize: 10.5, color: "#fff" },
  cabeza: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  enlace: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.magentaTinta },
  aviso: { flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, backgroundColor: color.velo },
  avisoNuevo: { backgroundColor: "#FDEAF4" },
  rielFila: { flexDirection: "row", alignItems: "center", gap: 13, height: 46, paddingHorizontal: 13, borderRadius: 14 },
  rielTexto: { flex: 1, fontFamily: fuente.textoFuerte, fontSize: 15, color: color.tinta2 },
  globoRiel: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: color.magenta, alignItems: "center", justifyContent: "center" },
  sinLeer: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.magenta, marginTop: 6 },
  leido: { width: 8 },
  medio: { flex: 1, minWidth: 0, gap: 2 },
  avisoTitulo: { flex: 1, fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta },
  avisoCuerpo: { fontFamily: fuente.texto, fontSize: 13, lineHeight: 18, color: color.tinta2 },
  noSono: { fontFamily: fuente.textoFuerte, fontSize: 11, color: color.tinta3 },
  estado: { padding: 14, borderRadius: 18, gap: 10 },
});
