/**
 * JAFFETT23 · Quien llega · «¿Quién gana?» y «Tus primeros tres»
 * ---------------------------------------------------------------------------
 * Artefacto 89 (22 dic 2026): directo al partido. El próximo de cada liga; tocar uno decide la
 * liga y abre ese y los dos que siguen. Es una capa encima de las pestañas, solo en Inicio, para
 * que el enlace de un grupo siga abriendo Grupos. Se va al guardar el primer marcador.
 */
import { ritmo } from "@jaffett23/reglas";
import { usePathname, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { CasillaCampo } from "@/liga/Casilla";
import { textoDia, textoHora } from "@/liga/fechas";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Corazon } from "@/ui/Coin";
import { useFuncion } from "@/ui/funciones";
import { Luces } from "@/ui/Luces";
import { Prenda } from "@/ui/Prenda";
import { useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import { contarPaso } from "./contar";
import { type LigaRitmo, type PartidoRitmo, useCambiarRitmo, useGuardarPrimeros, useMiRitmo, useRitmoPartidos } from "./datos";

const cuando = (iso: string) => `${textoDia(iso)} · ${textoHora(iso)}`;

export function Entrada() {
  const enInicio = usePathname() === "/";
  const mio = useMiRitmo().data;
  const toca = !!mio?.activo && ritmo(mio).paso === 1 && mio.marcadores === 0;
  const partidos = useRitmoPartidos(toca);
  // Sin partidos abiertos en ninguna liga no hay nada que elegir: Inicio sale completo.
  if (!toca || !enInicio || partidos.isError || partidos.data?.length === 0) return null;
  return <Capa ligas={partidos.data ?? null} />;
}

function Capa({ ligas }: { ligas: LigaRitmo[] | null }) {
  const margen = useSafeAreaInsets();
  // Se guarda la liga entera: si un partido empieza mientras se llena, la pantalla no se mueve sola.
  const [liga, setLiga] = useState<LigaRitmo | null>(null);
  return (
    <View style={[StyleSheet.absoluteFill, e.capa]} testID="ritmo-entrada" accessibilityViewIsModal>
      <Luces />
      <KeyboardAvoidingView style={e.lleno} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          contentContainerStyle={[e.contenido, { paddingTop: margen.top + 20, paddingBottom: margen.bottom + 20 }]}>
          <View style={e.columna}>
            {!ligas ? <ActivityIndicator color={color.magenta} style={{ marginTop: 80 }} />
              : liga ? <Primeros liga={liga} alVolver={() => setLiga(null)} />
              : <QuienGana ligas={ligas} alElegir={(l) => { contarPaso("puerta_quiniela"); setLiga(l); }} />}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ── ¿Quién gana? ────────────────────────────────────────────────────────────
function QuienGana({ ligas, alElegir }: { ligas: LigaRitmo[]; alElegir: (l: LigaRitmo) => void }) {
  const quieto = useReducedMotion();
  const router = useRouter();
  const cambiar = useCambiarRitmo();
  const uep = useFuncion("ultimo_en_pie").activa;
  const fantasy = useFuncion("fantasy").activa;
  const otro = (juego: "uep" | "fantasy") => {
    contarPaso(juego === "uep" ? "puerta_uep" : "puerta_fantasy");
    cambiar.mutate({ que: "todo" });
    router.setParams({ juego });
  };
  return (
    <>
      <Text style={e.titulo} accessibilityRole="header">{t.ritmo.quienGana}</Text>
      <View style={e.lista}>
        {ligas.map((l, i) => {
          const p = l.partidos[0]!;
          return (
            <Animated.View key={l.clave} entering={quieto ? undefined : FadeInDown.delay(i * 45).duration(260)}>
              <Pressable onPress={() => alElegir(l)} accessibilityRole="button" testID={`gana-${l.clave}`}
                accessibilityLabel={`${l.nombre}. ${p.local_nombre}, ${p.visitante_nombre}. ${cuando(p.inicia_en)}`}>
                {({ pressed }) => (
                  <Vidrio style={[e.partido, pressed ? e.apretado : {}]}>
                    <View style={e.entre}><Text style={e.liga}>{l.nombre}</Text><Text style={e.nota}>{cuando(p.inicia_en)}</Text></View>
                    <View style={e.entre}>
                      <View style={e.lado}><Prenda deporte={l.deporte} c1={p.local_color1} c2={p.local_color2} patron={p.local_patron} tamano={24} /><Text style={e.equipo} numberOfLines={1}>{p.local_nombre}</Text></View>
                      <View style={[e.lado, e.ladoDerecho]}><Text style={[e.equipo, e.derecha]} numberOfLines={1}>{p.visitante_nombre}</Text><Prenda deporte={l.deporte} c1={p.visitante_color1} c2={p.visitante_color2} patron={p.visitante_patron} tamano={24} /></View>
                    </View>
                  </Vidrio>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
      <View style={e.empuja} />
      {uep || fantasy ? (
        <View style={e.entre}>
          {uep ? <Puerta texto={t.home.ultimoEnPie} icono={<Corazon tamano={20} tinta={color.rojo} />} alTocar={() => otro("uep")} testID="puerta-uep" /> : null}
          {fantasy ? <Puerta texto={t.home.fantasy} icono={<Cancha />} alTocar={() => otro("fantasy")} testID="puerta-fantasy" /> : null}
        </View>
      ) : null}
    </>
  );
}

function Puerta({ texto, icono, alTocar, testID }: { texto: string; icono: React.ReactNode; alTocar: () => void; testID: string }) {
  return (
    <Pressable onPress={alTocar} style={e.mitad} accessibilityRole="button" testID={testID}>
      <Vidrio style={e.puerta}><View>{icono}</View><Text style={e.puertaTexto} numberOfLines={1}>{texto}</Text></Vidrio>
    </Pressable>
  );
}

const Cancha = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path d="M7 2.5h10A2.5 2.5 0 0119.5 5v14a2.5 2.5 0 01-2.5 2.5H7A2.5 2.5 0 014.5 19V5A2.5 2.5 0 017 2.5z" fill={color.verde} />
    <Path d="M4.5 12h15M9 2.5v3h6v-3M9 21.5v-3h6v3M14.5 12a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" stroke="#fff" strokeWidth={1.4} />
  </Svg>
);

// ── Tus primeros tres ───────────────────────────────────────────────────────
type Par = [string, string];
const TITULOS = [t.ritmo.primero, t.ritmo.primerosDos, t.ritmo.primerosTres];

function Primeros({ liga, alVolver }: { liga: LigaRitmo; alVolver: () => void }) {
  const quieto = useReducedMotion();
  const ahora = useAhora();
  const guardar = useGuardarPrimeros();
  const [pares, setPares] = useState<Record<number, Par>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  // Uno que empezó mientras se llenaba ya no se puede guardar: sale de la cuenta.
  const abiertos = liga.partidos.filter((p) => new Date(p.inicia_en).getTime() > ahora);
  const listo = (p: PartidoRitmo) => { const x = pares[p.partido_id]; return !!x && x[0] !== "" && x[1] !== ""; };
  const llenos = abiertos.filter(listo);
  const alGuardar = () => {
    setAviso(null);
    guardar.mutate(
      { liga: liga.liga_id, marcadores: llenos.map((p) => ({ partido: p.partido_id, local: Number(pares[p.partido_id]![0]), visitante: Number(pares[p.partido_id]![1]) })) },
      { onError: (err) => setAviso(/cerrado/.test(String((err as { message?: string }).message)) ? t.liga.yaCerro : t.aviso.algoFallo) },
    );
  };
  if (abiertos.length === 0) return <><Volver alTocar={alVolver} /><Text style={e.aviso}>{t.liga.yaCerro}</Text></>;
  return (
    <Animated.View style={e.crece} entering={quieto ? undefined : FadeIn.duration(220)} testID="ritmo-primeros">
      <Volver alTocar={alVolver} />
      <View style={e.entre}>
        <Text style={[e.titulo, e.tituloChico, e.flexible]} accessibilityRole="header">{TITULOS[abiertos.length - 1]}</Text>
        <View style={e.chip}><Text style={e.chipTexto} testID="ritmo-puntos">{llenos.length * 3} {t.ritmo.de} {abiertos.length * 3} {t.home.pts}</Text></View>
      </View>
      <Text style={[e.nota, e.bajoTitulo]}>{liga.nombre} · {liga.jornada}</Text>
      <View style={e.lista}>
        {abiertos.map((p) => (
          <Vidrio key={p.partido_id} style={e.ficha}>
            <Text style={e.nota}>{cuando(p.inicia_en)}</Text>
            {([0, 1] as const).map((lado) => {
              const par = pares[p.partido_id] ?? ["", ""];
              const nombre = lado === 0 ? p.local_nombre : p.visitante_nombre;
              const poner = (v: string) => setPares((antes) => {
                const x: Par = [...(antes[p.partido_id] ?? ["", ""])];
                x[lado] = v;
                return { ...antes, [p.partido_id]: x };
              });
              return (
                <View key={lado} style={e.renglon}>
                  <Prenda deporte={liga.deporte} c1={lado ? p.visitante_color1 : p.local_color1} c2={lado ? p.visitante_color2 : p.local_color2} patron={lado ? p.visitante_patron : p.local_patron} tamano={28} />
                  <Text style={[e.equipo, e.flexible]} numberOfLines={1}>{nombre}</Text>
                  {liga.deporte === "americano"
                    ? <CasillaCampo tamano="grande" valor={par[lado]} digitos={String(liga.marcador_max).length} alCambiar={poner} etiqueta={`${t.liga.puntos}, ${nombre}`} testID={`ritmo-${p.partido_id}-${lado}`} />
                    : <Teclas valor={par[lado]} max={liga.marcador_max} nombre={nombre} alCambiar={poner} testID={`ritmo-${p.partido_id}-${lado}`} />}
                </View>
              );
            })}
          </Vidrio>
        ))}
      </View>
      {aviso ? <Text style={e.aviso} accessibilityLiveRegion="polite">{aviso}</Text> : null}
      <View style={e.empuja} />
      <Boton texto={t.ritmo.guardar} ocupado={guardar.isPending} deshabilitado={llenos.length < abiertos.length} alPulsar={alGuardar} testID="ritmo-guardar" />
    </Animated.View>
  );
}

function Volver({ alTocar }: { alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} hitSlop={10} style={e.volver} accessibilityRole="button" accessibilityLabel={t.ritmo.volver} testID="ritmo-volver">
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none"><Path d="M15 5l-7 7 7 7" stroke={color.tinta} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>
    </Pressable>
  );
}

/** Menos, la cifra y más. Vacía, el primer toque pone 0 con menos y 1 con más. */
function Teclas({ valor, max, nombre, alCambiar, testID }: { valor: string; max: number; nombre: string; alCambiar: (v: string) => void; testID: string }) {
  const n = valor === "" ? null : Number(valor);
  const tecla = (signo: -1 | 1) => (
    <Pressable onPress={() => alCambiar(String(Math.min(max, Math.max(0, (n ?? 0) + signo))))} style={({ pressed }) => [e.tecla, pressed && e.teclaApretada]}
      accessibilityRole="button" accessibilityLabel={`${signo < 0 ? t.ritmo.menos : t.ritmo.mas}, ${nombre}`} testID={`${testID}-${signo < 0 ? "menos" : "mas"}`}>
      <Svg width={16} height={16} viewBox="0 0 16 16"><Path d={signo < 0 ? "M3 8h10" : "M3 8h10M8 3v10"} stroke={color.tinta} strokeWidth={2.2} strokeLinecap="round" /></Svg>
    </Pressable>
  );
  return (
    <View style={e.teclas}>
      {tecla(-1)}
      <Text style={[e.cifra, n == null && e.cifraVacia]} accessibilityLiveRegion="polite">{n ?? "–"}</Text>
      {tecla(1)}
    </View>
  );
}

const e = StyleSheet.create({
  capa: { backgroundColor: color.fondo, zIndex: 700, elevation: 700 },
  lleno: { flex: 1 },
  contenido: { flexGrow: 1, paddingHorizontal: 16, alignItems: "center" },
  columna: { flexGrow: 1, width: "100%", maxWidth: 520 },
  crece: { flexGrow: 1 },
  titulo: { fontFamily: fuente.titulo, fontSize: 30, lineHeight: 36, color: color.tinta, letterSpacing: -0.8 },
  tituloChico: { fontSize: 25, lineHeight: 30 },
  lista: { gap: 10, marginTop: 14 },
  empuja: { flexGrow: 1, minHeight: 18 },
  entre: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  partido: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20, gap: 8 },
  apretado: { borderColor: color.magenta },
  liga: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2 },
  nota: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  bajoTitulo: { marginTop: 2 },
  lado: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 },
  ladoDerecho: { justifyContent: "flex-end" },
  derecha: { textAlign: "right" },
  equipo: { flexShrink: 1, fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, letterSpacing: -0.3 },
  flexible: { flex: 1, minWidth: 0 },
  mitad: { flex: 1, minWidth: 0 },
  puerta: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 50, borderRadius: radio.boton, paddingHorizontal: 10 },
  puertaTexto: { flexShrink: 1, fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  chip: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: radio.pildora, backgroundColor: color.lima },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  ficha: { padding: 14, borderRadius: 20, gap: 8 },
  renglon: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46 },
  teclas: { flexDirection: "row", alignItems: "center" },
  tecla: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#fff", borderWidth: 1, borderColor: color.linea },
  teclaApretada: { backgroundColor: color.velo },
  cifra: { width: 38, textAlign: "center", fontFamily: fuente.titulo, fontSize: 24, color: color.tinta, fontVariant: ["tabular-nums"] },
  cifraVacia: { color: color.tinta3 },
  volver: { width: 36, height: 36, marginLeft: -8, marginBottom: 4, alignItems: "center", justifyContent: "center" },
  aviso: { marginTop: 12, fontFamily: fuente.textoFuerte, fontSize: 13, color: color.rojoTinta },
});
