/**
 * La ceremonia de fin de temporada (D1, elegido el 14 dic 2026): primero el Telón (A) y
 * después «Tu temporada» (C).
 *   Telón          → pantalla completa: confeti, el campeón de tu país al centro y el podio.
 *   Tu temporada   → páginas que se tocan: tus cifras, tú contra Pronos, el podio (y los
 *                    campeones de tus grupos) y, si ganaste, «Eres campeón» con el anillo.
 * Si alguien cierra desde el Telón o a media temporada, «Tu temporada» sale una vez más la
 * próxima vez que abra la app, y ya (lo cuenta la base: ceremonia_vista con 'salto').
 * Es una capa encima de las pestañas, como «Actualizamos los términos», que va por encima.
 */
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useNombre } from "@/persona/datos";
import { useSesion } from "@/sesion/Sesion";
import { useYo } from "@/yo/datos";
import { color, fuente, gelatina, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar, BlobatarGrande } from "@/ui/Blobatar";
import { Boton } from "@/ui/Boton";
import { type Ceremonia as DatosCeremonia, type LugarPodio, useCeremoniaVista, useMiCeremonia } from "./datos";
import { campeonDe } from "./Salon";
import { Copa } from "./Sello";

type Pagina = "telon" | "cifras" | "duelo" | "podio" | "eres";

/** Qué páginas tiene la ceremonia de cada quien. Sin campeón en el país (no llegó al mínimo)
 *  no hay Telón ni podio; sin jornadas contra Pronos, no hay duelo. */
export function paginasDe(c: DatosCeremonia): Pagina[] {
  const campeon = campeonDe(c.podio);
  const p: Pagina[] = [];
  if (c.paso === "telon" && campeon) p.push("telon");
  p.push("cifras");
  if (c.mio.duelo && c.mio.duelo.gane + c.mio.duelo.perdi > 0) p.push("duelo");
  if (c.podio.length > 0 || c.grupos.length > 0) p.push("podio");
  if (c.soy_campeon) p.push("eres");
  return p;
}

const ordinal = (n: number | null) => (n == null ? "—" : `${n}.º`);

export function Ceremonia() {
  const datos = useMiCeremonia().data;
  // Se cierra al momento: la base se entera en segundo plano.
  const [cerrada, setCerrada] = useState<number | null>(null);
  if (!datos || cerrada === datos.temporada_id) return null;
  return <Capa key={datos.temporada_id} c={datos} alCerrar={() => setCerrada(datos.temporada_id)} />;
}

function Capa({ c, alCerrar }: { c: DatosCeremonia; alCerrar: () => void }) {
  const margen = useSafeAreaInsets();
  const vista = useCeremoniaVista();
  const paginas = useMemo(() => paginasDe(c), [c]);
  const [i, setI] = useState(0);
  const pagina = paginas[i]!;
  const temporada: Pagina[] = paginas.filter((p) => p !== "telon");
  const enTemporada = temporada.indexOf(pagina);

  // Ver el Telón cuenta en cuanto se ve: si la app se cierra ahí, la próxima vez sigue en «Tu temporada».
  useEffect(() => {
    if (pagina === "telon") {
      if (Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (c.paso === "telon") vista.mutate({ temporada: c.temporada_id, que: "telon" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina === "telon"]);

  const saltar = () => { vista.mutate({ temporada: c.temporada_id, que: "salto" }); alCerrar(); };
  const terminar = () => { vista.mutate({ temporada: c.temporada_id, que: "temporada" }); alCerrar(); };
  const ultima = i === paginas.length - 1;
  const avanzar = () => (ultima ? terminar() : setI(i + 1));
  const volver = () => setI(Math.max(pagina === "telon" ? 0 : paginas.indexOf(temporada[0]!), i - 1));

  return (
    <View style={[StyleSheet.absoluteFill, e.capa, pagina === "eres" && e.capaOro]} testID="ceremonia">
      {pagina === "telon" ? <Confeti /> : null}
      <View style={[e.arriba, { paddingTop: margen.top + 10 }]}>
        {pagina === "telon" ? <View style={{ flex: 1 }} /> : (
          <View style={e.barras} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: temporada.length, now: enTemporada + 1 }}>
            {temporada.map((p, n) => <View key={p} style={[e.barra, n <= enTemporada && e.barraLlena]} />)}
          </View>
        )}
        <Pressable onPress={saltar} hitSlop={12} style={e.cerrar} accessibilityRole="button" accessibilityLabel={t.campeones.cerrar} testID="ceremonia-cerrar">
          <Svg width={14} height={14} viewBox="0 0 14 14"><Path d="M2 2l10 10M12 2L2 12" stroke={color.tinta} strokeWidth={2.2} strokeLinecap="round" /></Svg>
        </Pressable>
      </View>

      {pagina === "telon" ? (
        <Telon c={c} />
      ) : (
        // Tocar la mitad izquierda regresa; la derecha avanza, como unas historias.
        <View style={e.cuerpo}>
          <View key={pagina} style={e.pagina}>
            {pagina === "cifras" ? <Cifras c={c} /> : pagina === "duelo" ? <Duelo c={c} /> : pagina === "podio" ? <Podio c={c} /> : <Eres c={c} />}
          </View>
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View style={e.zonas}>
              <Pressable style={{ flex: 1 }} onPress={volver} accessibilityElementsHidden importantForAccessibility="no" />
              <Pressable style={{ flex: 1 }} onPress={avanzar} accessibilityElementsHidden importantForAccessibility="no" />
            </View>
          </View>
        </View>
      )}

      <View style={[e.abajo, { paddingBottom: margen.bottom + 16 }]}>
        {pagina === "telon"
          ? <Boton texto={t.campeones.tuTemporada} alPulsar={avanzar} testID="ceremonia-tu-temporada" />
          : <Boton papel={ultima ? "primario" : "oscuro"} texto={ultima ? t.campeones.listo : t.campeones.siguiente} alPulsar={avanzar} testID="ceremonia-siguiente" />}
      </View>
    </View>
  );
}

// ── El Telón ────────────────────────────────────────────────────────────────
function Telon({ c }: { c: DatosCeremonia }) {
  const nombre = useNombre();
  const quieto = useReducedMotion();
  const campeon = campeonDe(c.podio)!;
  const resto = c.podio.filter((p) => p !== campeon);
  const entra = (n: number) => (quieto ? undefined : FadeInDown.delay(500 + n * 120).springify().damping(16));
  return (
    <View style={e.telon} testID="ceremonia-telon">
      <Text style={e.ceja}>{c.liga_nombre}</Text>
      <Animated.View entering={quieto ? undefined : ZoomIn.springify().damping(gelatina.damping).stiffness(gelatina.stiffness)} style={e.halo}>
        <BlobatarGrande usuario={campeon.usuario} semilla={campeon.semilla} tamano={132} />
      </Animated.View>
      <Animated.View entering={entra(0)} style={e.pildoraOro}>
        <Copa tamano={14} />
        <Text style={e.pildoraOroTexto}>{t.campeones.campeon} · {c.temporada}</Text>
      </Animated.View>
      <Animated.Text entering={entra(1)} style={e.nombreCampeon} numberOfLines={1} adjustsFontSizeToFit>{nombre(campeon.usuario)}</Animated.Text>
      <Animated.Text entering={entra(2)} style={e.notaCampeon}>
        {campeon.puntos} {t.campeones.puntos}{campeon.exactos != null ? ` · ${campeon.exactos} ${t.campeones.exactos}` : ""}
      </Animated.Text>
      <Animated.View entering={entra(3)} style={e.resto}>
        {resto.map((p) => <Renglon key={`${p.lugar}-${p.usuario}`} p={p} />)}
      </Animated.View>
    </View>
  );
}

function Renglon({ p }: { p: LugarPodio }) {
  const nombre = useNombre();
  return (
    <View style={e.renglon}>
      <Text style={e.renglonLugar}>{p.lugar}</Text>
      <Blobatar usuario={p.usuario} semilla={p.semilla} esIa={p.es_ia} tamano={26} />
      <Text style={e.renglonNombre} numberOfLines={1}>{nombre(p.usuario)}</Text>
      {p.es_ia ? <View style={e.ia}><Text style={e.iaTexto}>IA</Text></View> : null}
      <Text style={e.renglonCifra}>{p.puntos}</Text>
    </View>
  );
}

const COLORES_CONFETI = [color.campeon, color.magenta, color.lima, color.hielo, color.verde];

function Confeti() {
  const quieto = useReducedMotion();
  const { width, height } = useWindowDimensions();
  if (quieto) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: 28 }, (_, n) => <Papelito key={n} n={n} ancho={width} alto={height} />)}
    </View>
  );
}

/** Cae dos veces y se va: una fiesta, no un salvapantallas. */
function Papelito({ n, ancho, alto }: { n: number; ancho: number; alto: number }) {
  const y = useSharedValue(-30);
  const x = ((n * 97) % 100) / 100 * ancho;
  const dura = 2400 + ((n * 137) % 1300);
  useEffect(() => {
    y.value = withDelay((n * 83) % 900, withRepeat(withTiming(alto + 30, { duration: dura, easing: Easing.in(Easing.quad) }), 2, false));
  }, [y, n, alto, dura]);
  const giro = n % 2 ? 1 : -1;
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { translateX: Math.sin(y.value / 60 + n) * 14 }, { rotate: `${giro * y.value * 0.9}deg` }] }));
  return <Animated.View style={[e.papelito, { left: x, backgroundColor: COLORES_CONFETI[n % COLORES_CONFETI.length], width: n % 3 ? 7 : 10, height: n % 3 ? 13 : 7 }, estilo]} />;
}

// ── Tu temporada ────────────────────────────────────────────────────────────
function Cifras({ c }: { c: DatosCeremonia }) {
  const m = c.mio;
  return (
    <Animated.View entering={FadeIn.duration(220)} style={e.hoja} testID="ceremonia-cifras">
      <Text style={e.cejaPagina}>{t.campeones.tu} {c.temporada}</Text>
      <Text style={e.gigante} adjustsFontSizeToFit numberOfLines={1}>{m.puntos ?? 0}</Text>
      <Text style={e.sub}>{ordinal(m.puesto)} {t.campeones.deCuantos} {m.de ?? "—"} {t.campeones.enTuPais}</Text>
      <View style={e.pildoras}>
        <View style={e.pildoraLima}><Text style={e.pildoraLimaTexto}>{m.exactos ?? 0} {t.campeones.exactos}</Text></View>
      </View>
      {m.mejor_jornada ? (
        <View style={e.tarjeta}>
          <Text style={e.tarjetaRotulo}>{t.campeones.mejorJornada}</Text>
          <View style={e.tarjetaFila}>
            <Text style={e.tarjetaNombre}>{m.mejor_jornada.nombre}</Text>
            <Text style={e.tarjetaCifra}>{m.mejor_jornada.puntos}</Text>
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

function Duelo({ c }: { c: DatosCeremonia }) {
  const d = c.mio.duelo!;
  const mios = d.mios ?? 0, suyos = d.suyos ?? 0, tope = Math.max(mios, suyos, 1);
  return (
    <Animated.View entering={FadeIn.duration(220)} style={e.hoja} testID="ceremonia-duelo">
      <Text style={e.cejaPagina}>{t.campeones.contraPronos}</Text>
      <Text style={e.gigante} adjustsFontSizeToFit numberOfLines={1}>{d.gane}–{d.perdi}</Text>
      <Text style={e.sub}>{t.campeones.ganadasPerdidas}</Text>
      <View style={e.barrasDuelo}>
        <BarraDuelo rotulo={t.campeones.tuMayus} cifra={mios} parte={mios / tope} tuya />
        <BarraDuelo rotulo={t.campeones.pronos} cifra={suyos} parte={suyos / tope} />
      </View>
    </Animated.View>
  );
}

function BarraDuelo({ rotulo, cifra, parte, tuya }: { rotulo: string; cifra: number; parte: number; tuya?: boolean }) {
  const quieto = useReducedMotion();
  const ancho = useSharedValue(quieto ? parte : 0.2);
  useEffect(() => { if (!quieto) ancho.value = withSpring(Math.max(parte, 0.2), gelatina); }, [ancho, parte, quieto]);
  const estilo = useAnimatedStyle(() => ({ width: `${ancho.value * 100}%` }));
  return (
    <Animated.View style={[e.barraDuelo, tuya ? e.barraTuya : e.barraPronos, estilo]}>
      <Text style={[e.barraRotulo, tuya && { color: color.limaTinta }]}>{rotulo}</Text>
      <Text style={[e.barraCifra, tuya && { color: color.limaTinta }]}>{cifra}</Text>
    </Animated.View>
  );
}

function Podio({ c }: { c: DatosCeremonia }) {
  const nombre = useNombre();
  const porLugar = (n: number) => c.podio.find((p) => p.lugar === n && (n !== 1 || p.titulo)) ?? c.podio.find((p) => p.lugar === n);
  const orden = [porLugar(2), porLugar(1), porLugar(3)];
  return (
    <Animated.View entering={FadeIn.duration(220)} style={e.hoja} testID="ceremonia-podio">
      <Text style={e.cejaPagina}>{t.campeones.podio} · {c.temporada}</Text>
      {c.podio.length > 0 ? (
        <View style={e.podio}>
          {orden.map((p, n) => p ? <Escalon key={p.usuario} p={p} alto={[96, 140, 70][n]!} retraso={[200, 450, 0][n]!} nombre={nombre(p.usuario)} /> : <View key={n} style={{ flex: 1 }} />)}
        </View>
      ) : null}
      {c.grupos.length > 0 ? (
        <View style={e.tarjeta}>
          <Text style={e.tarjetaRotulo}>{t.campeones.tusGrupos}</Text>
          {c.grupos.map((g) => (
            <View key={g.grupo} style={e.tarjetaFila}>
              <Text style={[e.tarjetaNombre, { flex: 1 }]} numberOfLines={1}>{g.grupo}</Text>
              <Text style={e.grupoCampeon} numberOfLines={1}>{nombre(g.campeon)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Animated.View>
  );
}

function Escalon({ p, alto, retraso, nombre }: { p: LugarPodio; alto: number; retraso: number; nombre: string }) {
  const quieto = useReducedMotion();
  const h = useSharedValue(quieto ? alto : 0);
  useEffect(() => { if (!quieto) h.value = withDelay(retraso, withSpring(alto, gelatina)); }, [h, alto, retraso, quieto]);
  const estilo = useAnimatedStyle(() => ({ height: h.value }));
  const oro = p.titulo;
  return (
    <View style={e.escalonCaja}>
      <View style={oro ? e.haloChico : undefined}><Blobatar usuario={p.usuario} semilla={p.semilla} esIa={p.es_ia} tamano={oro ? 54 : 42} /></View>
      <Text style={e.escalonNombre} numberOfLines={1}>{nombre}</Text>
      <Animated.View style={[e.escalon, oro ? e.escalonOro : p.es_ia ? e.escalonIa : null, estilo]}>
        <Text style={[e.escalonLugar, oro && { color: color.campeonTinta }]}>{p.lugar}</Text>
        <Text style={[e.escalonCifra, oro && { color: color.campeonTinta }]}>{p.puntos}</Text>
      </Animated.View>
    </View>
  );
}

function Eres({ c }: { c: DatosCeremonia }) {
  const quieto = useReducedMotion();
  // El título puede ser del país o de un grupo: el Blobatar es el mío, con el anillo puesto.
  const y = useYo().data;
  const { perfil } = useSesion();
  const usuario = y?.usuario ?? perfil?.usuario ?? null;
  const yo = usuario ? { usuario, semilla: y?.semilla ?? null } : null;
  return (
    <Animated.View entering={FadeIn.duration(260)} style={[e.hoja, e.eres]} testID="ceremonia-eres">
      {yo ? (
        <Animated.View entering={quieto ? undefined : ZoomIn.springify().damping(gelatina.damping).stiffness(gelatina.stiffness)} style={e.halo}>
          <BlobatarGrande usuario={yo.usuario} semilla={yo.semilla} puestos={["anillo"]} tamano={140} />
        </Animated.View>
      ) : null}
      <Text style={e.eresTitulo}>{t.campeones.eresCampeon}</Text>
      <View style={e.pildoraOro}><Copa tamano={14} /><Text style={e.pildoraOroTexto}>{c.liga_nombre} · {c.temporada}</Text></View>
      <Text style={e.sub}>{t.campeones.anilloTuyo}</Text>
    </Animated.View>
  );
}

const e = StyleSheet.create({
  capa: { backgroundColor: color.fondo, zIndex: 800, elevation: 800 },
  capaOro: { backgroundColor: color.campeonVelo },
  arriba: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20 },
  barras: { flex: 1, flexDirection: "row", gap: 5 },
  barra: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.linea },
  barraLlena: { backgroundColor: color.tinta },
  cerrar: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: color.velo },
  cuerpo: { flex: 1 },
  pagina: { flex: 1 },
  zonas: { flex: 1, flexDirection: "row" },
  abajo: { paddingHorizontal: 20, paddingTop: 8, width: "100%", maxWidth: 520, alignSelf: "center" },

  telon: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 24 },
  ceja: { fontFamily: fuente.textoNegro, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: color.tinta2 },
  halo: { padding: 10, borderRadius: 999, borderWidth: 4, borderColor: color.campeon, backgroundColor: color.campeonVelo, marginVertical: 6 },
  pildoraOro: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radio.pildora, backgroundColor: color.campeon },
  pildoraOroTexto: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.campeonTinta },
  nombreCampeon: { fontFamily: fuente.titulo, fontSize: 38, color: color.tinta, letterSpacing: -1, maxWidth: "100%" },
  notaCampeon: { fontFamily: fuente.texto, fontSize: 16, color: color.tinta2, fontVariant: ["tabular-nums"] },
  resto: { width: "100%", maxWidth: 360, gap: 6, marginTop: 14 },
  renglon: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: color.velo },
  renglonLugar: { width: 16, fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta2, textAlign: "center" },
  renglonNombre: { flex: 1, minWidth: 0, fontFamily: fuente.textoFuerte, fontSize: 15, color: color.tinta },
  renglonCifra: { fontFamily: fuente.titulo, fontSize: 17, color: color.tinta, fontVariant: ["tabular-nums"] },
  ia: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: color.lima },
  iaTexto: { fontFamily: fuente.textoNegro, fontSize: 9, letterSpacing: 0.5, color: color.limaTinta },
  papelito: { position: "absolute", top: 0, borderRadius: 2 },

  hoja: { flex: 1, width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 24, paddingTop: 30, gap: 10 },
  cejaPagina: { fontFamily: fuente.texto, fontSize: 20, color: color.tinta2 },
  gigante: { fontFamily: fuente.titulo, fontSize: 112, lineHeight: 118, color: color.tinta, letterSpacing: -5, fontVariant: ["tabular-nums"] },
  sub: { fontFamily: fuente.textoNegro, fontSize: 20, color: color.tinta, letterSpacing: -0.3 },
  pildoras: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  pildoraLima: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radio.pildora, backgroundColor: color.lima },
  pildoraLimaTexto: { fontFamily: fuente.textoNegro, fontSize: 15, color: color.limaTinta },
  tarjeta: { marginTop: 16, gap: 8, padding: 16, borderRadius: radio.tarjeta - 6, backgroundColor: color.velo },
  tarjetaRotulo: { fontFamily: fuente.textoNegro, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta2 },
  tarjetaFila: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 },
  tarjetaNombre: { fontFamily: fuente.textoFuerte, fontSize: 17, color: color.tinta },
  tarjetaCifra: { fontFamily: fuente.titulo, fontSize: 26, color: color.tinta, fontVariant: ["tabular-nums"] },
  grupoCampeon: { maxWidth: "50%", fontFamily: fuente.textoNegro, fontSize: 15, color: color.campeonTinta },

  barrasDuelo: { gap: 10, marginTop: 22 },
  barraDuelo: { minWidth: 120, height: 52, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 },
  barraTuya: { backgroundColor: color.lima },
  barraPronos: { backgroundColor: color.velo },
  barraRotulo: { fontFamily: fuente.textoNegro, fontSize: 17, color: color.tinta },
  barraCifra: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, fontVariant: ["tabular-nums"] },

  podio: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 24, height: 270 },
  escalonCaja: { flex: 1, alignItems: "center", gap: 6 },
  haloChico: { padding: 4, borderRadius: 999, borderWidth: 3, borderColor: color.campeon },
  escalonNombre: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta, maxWidth: "100%" },
  escalon: { width: "100%", borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: color.velo, alignItems: "center", paddingTop: 8, overflow: "hidden" },
  escalonOro: { backgroundColor: color.campeon },
  escalonIa: { backgroundColor: color.lima },
  escalonLugar: { fontFamily: fuente.titulo, fontSize: 24, color: color.tinta },
  escalonCifra: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2, fontVariant: ["tabular-nums"] },

  eres: { alignItems: "center", justifyContent: "center", paddingTop: 0 },
  eresTitulo: { fontFamily: fuente.titulo, fontSize: 40, color: color.tinta, letterSpacing: -1.2, textAlign: "center" },
});
