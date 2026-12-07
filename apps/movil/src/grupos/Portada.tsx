/**
 * La portada de dentro de un grupo (031, variante B) y la hoja para cambiarla (forma de C).
 * La portada es ancha (168 de alto), con el nombre encima de un degradado; quien
 * administra ve «Cambiar». Mientras una foto se revisa, solo quien la subió la ve,
 * atenuada y con el anillo; los demás siguen viendo la imagen anterior.
 */
import { useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { color, fuente, radio } from "@/tema";
import { localeApp, t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { FondoGrupo, type ConCara } from "./Cara";
import { elegirFoto, type EnRevision, errorDeImagen, useCupoImagen, usePortada, useSubirFoto } from "./imagen";
import { Hoja } from "./Piezas";
import { FONDO_PORTADA, PORTADAS, type Portada, PortadaCasa } from "./portadas";

export const ALTO_PORTADA = 168;

/** Lo más que se espera a que la hoja termine de irse antes de abrir la galería (el fundido dura ~300 ms). */
const ESPERA_HOJA_MS = 650;

const fecha = (iso: string) => new Date(iso).toLocaleDateString(localeApp, { weekday: "long", day: "numeric", month: "long" });

type Resultado = { tipo: "rechazada"; vetada: string | null } | { tipo: "fallo" } | { tipo: "error"; texto: string };

export function PortadaGrupo({ g, soyAdmin, arriba, abajo }: { g: ConCara & { id: string }; soyAdmin: boolean; arriba?: React.ReactNode; abajo: React.ReactNode }) {
  const [hoja, setHoja] = useState(false);
  const [revision, setRevision] = useState<EnRevision | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const subir = useSubirFoto(g.id);

  // La galería no se abre en el mismo instante en que se cierra la hoja: en iOS, presentar una
  // pantalla mientras un modal se retira no hace nada (ni error), y así «Subir foto» parecía muerto
  // (7 dic 2026: la hoja se abría y las portadas se guardaban, pero nunca llegó una foto a la base).
  // En iOS se espera al aviso de la hoja ya cerrada, con un respaldo por si no llega; en Android y en
  // la web se abre al momento (la web exige que salga del mismo toque).
  const galeriaPendiente = useRef(false);
  const respaldo = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abrirGaleriaPendiente = () => {
    if (!galeriaPendiente.current) return;
    galeriaPendiente.current = false;
    if (respaldo.current) { clearTimeout(respaldo.current); respaldo.current = null; }
    void alElegirFoto();
  };
  const pedirFoto = () => {
    setHoja(false);
    setResultado(null);
    if (Platform.OS !== "ios") { void alElegirFoto(); return; }
    galeriaPendiente.current = true;
    respaldo.current = setTimeout(abrirGaleriaPendiente, ESPERA_HOJA_MS);
  };

  const alElegirFoto = async () => {
    let foto: Awaited<ReturnType<typeof elegirFoto>>;
    try { foto = await elegirFoto(); } catch { setResultado({ tipo: "error", texto: t.grupos.imagen.errSubir }); return; }
    if (!foto) return;
    setRevision({ uri: foto.uri });
    subir.mutate(foto, {
      onSuccess: (v) => {
        setRevision(null);
        if (v.estado === "rechazada") setResultado({ tipo: "rechazada", vetada: v.vetada_hasta });
        else if (v.estado === "fallo") setResultado({ tipo: "fallo" });
      },
      onError: (err) => {
        setRevision(null);
        const { codigo, fecha: f } = errorDeImagen(err);
        const texto = codigo === "tope_semanal" && f ? `${t.grupos.imagen.sinCupo} ${fecha(f)}.`
          : codigo === "imagen_vetada" && f ? `${t.grupos.imagen.vetada} ${fecha(f)}.`
          : codigo === "ya_revisando" ? t.grupos.imagen.yaRevisando : t.grupos.imagen.errSubir;
        setResultado({ tipo: "error", texto });
      },
    });
  };

  return (
    <>
      <View style={e.portada} testID="grupo-portada">
        <FondoGrupo g={g} local={revision?.uri} siglaGrande={72} />
        <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100" pointerEvents="none">
          <Defs><LinearGradient id="sombra" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#080614" stopOpacity={0.28} /><Stop offset="0.38" stopColor="#080614" stopOpacity={0} /><Stop offset="0.5" stopColor="#080614" stopOpacity={0} /><Stop offset="1" stopColor="#080614" stopOpacity={0.74} /></LinearGradient></Defs>
          <Rect width={100} height={100} fill="url(#sombra)" />
        </Svg>
        {revision ? <View style={e.velo}><ActivityIndicator color="#fff" size="large" /></View> : null}
        {soyAdmin ? (
          <Pressable onPress={() => setHoja(true)} disabled={!!revision} style={[e.cambiar, revision && e.cambiarRevision]} hitSlop={8} accessibilityRole="button"
            accessibilityLabel={t.grupos.imagen.titulo} testID="portada-cambiar">
            {revision ? null : <Svg width={12} height={12} viewBox="0 0 24 24" fill="none"><Path d="M5 19l1-4 9.5-9.5 3 3L9 18z" stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" /></Svg>}
            <Text style={e.cambiarTexto}>{revision ? t.grupos.imagen.revisando : t.grupos.imagen.cambiar}</Text>
          </Pressable>
        ) : null}
        {arriba ? <View style={e.arriba}>{arriba}</View> : null}
        <View style={e.pie}>{abajo}</View>
      </View>

      {revision ? (
        <View style={[e.aviso, e.avisoRevision]} accessibilityLiveRegion="polite" testID="imagen-revisando">
          <Text style={[e.avisoTitulo, { color: "#5E3A00" }]}>{t.grupos.imagen.revisandoTitulo}</Text>
          <Text style={[e.avisoTexto, { color: "#5E3A00" }]}>{t.grupos.imagen.revisandoTexto}</Text>
        </View>
      ) : null}
      {resultado ? (
        <View style={[e.aviso, resultado.tipo === "rechazada" ? e.avisoNo : e.avisoNeutro]} accessibilityRole="alert" testID={`imagen-${resultado.tipo}`}>
          <Text style={[e.avisoTitulo, resultado.tipo === "rechazada" && { color: "#7D1518" }]}>
            {resultado.tipo === "rechazada" ? t.grupos.imagen.rechazadaTitulo : resultado.tipo === "fallo" ? t.grupos.imagen.falloTitulo : t.grupos.imagen.titulo}
          </Text>
          <Text style={[e.avisoTexto, resultado.tipo === "rechazada" && { color: "#7D1518" }]}>
            {resultado.tipo === "rechazada" ? t.grupos.imagen.rechazadaTexto : resultado.tipo === "fallo" ? t.grupos.imagen.falloTexto : resultado.texto}
            {resultado.tipo === "rechazada" && resultado.vetada ? ` ${t.grupos.imagen.vetadaTras} ${fecha(resultado.vetada)}.` : ""}
          </Text>
          <View style={e.renglon}>
            <View style={e.mitad}><Boton papel="claro" texto={t.grupos.imagen.entendido} alPulsar={() => setResultado(null)} testID="imagen-entendido" /></View>
            {resultado.tipo === "rechazada" && resultado.vetada ? null : (
              <View style={e.mitad}><Boton papel="oscuro" texto={t.grupos.imagen.elegirOtra} alPulsar={() => { setResultado(null); setHoja(true); }} testID="imagen-otra" /></View>
            )}
          </View>
        </View>
      ) : null}

      {soyAdmin ? <HojaImagen g={g} visible={hoja} alCerrar={() => setHoja(false)} alTerminarDeCerrar={abrirGaleriaPendiente} alSubir={pedirFoto} /> : null}
    </>
  );
}

function HojaImagen({ g, visible, alCerrar, alTerminarDeCerrar, alSubir }: { g: ConCara & { id: string }; visible: boolean; alCerrar: () => void; alTerminarDeCerrar: () => void; alSubir: () => void }) {
  const portada = usePortada(g.id);
  const cupo = useCupoImagen(g.id, visible);
  const [error, setError] = useState<string | null>(null);
  const [ancho, setAncho] = useState(0);
  const casilla = Math.floor((ancho - 3 * 8) / 4);
  const tiene = !!g.imagen || !!g.portada;
  const poner = (p: Portada | null) => portada.mutate(p, { onSuccess: alCerrar, onError: () => setError(t.grupos.imagen.errSubir) });
  const vetada = cupo.data?.vetada_hasta;
  const quedan = cupo.data?.quedan;
  const sinFotos = !!vetada || quedan === 0;
  return (
    <Hoja visible={visible} alCerrar={() => { setError(null); alCerrar(); }} alTerminarDeCerrar={alTerminarDeCerrar} testID="hoja-imagen">
      <Text style={e.titulo}>{t.grupos.imagen.titulo}</Text>
      <Text style={e.nota}>{t.grupos.imagen.sub}</Text>
      {/* Medidas en números y no en porcentajes: en el iPhone, «22.6 %» con aspectRatio dentro de la
          hoja dejaba las casillas en cero y la rejilla salía en blanco. */}
      <View style={e.rejilla} onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)} testID="portadas">
        {ancho > 0 && PORTADAS.map((p) => {
          const puesta = g.portada === p && !g.imagen;
          return (
            <Pressable key={p} onPress={() => poner(p)} disabled={portada.isPending} style={[e.casilla, { width: casilla, height: casilla, backgroundColor: FONDO_PORTADA[p] }, puesta && e.casillaPuesta]}
              accessibilityRole="button" accessibilityState={{ selected: puesta }} accessibilityLabel={`${t.grupos.imagen.portadaDe}: ${t.grupos.imagen.nombres[p]}`} testID={`portada-${p}`}>
              <PortadaCasa clave={p} />
            </Pressable>
          );
        })}
      </View>
      {portada.isPending ? <ActivityIndicator color={color.magenta} /> : null}
      <Pressable onPress={alSubir} disabled={sinFotos || cupo.isPending} style={[e.opcion, (sinFotos || cupo.isPending) && { opacity: 0.45 }]} accessibilityRole="button" testID="imagen-subir">
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none"><Path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14" stroke={color.tinta} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" /></Svg>
        <View style={{ flex: 1 }}>
          <Text style={e.opcionTexto}>{t.grupos.imagen.subirFoto}</Text>
          {vetada ? <Text style={e.opcionNota}>{t.grupos.imagen.vetada} {fecha(vetada)}. {t.grupos.imagen.vetadaNota}</Text>
            : quedan != null ? <Text style={e.opcionNota} testID="imagen-cupo">{quedan === 0 ? t.grupos.imagen.sinCupoCorto : `${quedan} ${quedan === 1 ? t.grupos.imagen.quedan1 : t.grupos.imagen.quedan}`}</Text> : null}
        </View>
      </Pressable>
      {tiene ? (
        <Pressable onPress={() => poner(null)} disabled={portada.isPending} style={[e.opcion, e.opcionPeligro]} accessibilityRole="button" testID="imagen-quitar">
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none"><Path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" stroke={color.rojo} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" /></Svg>
          <Text style={[e.opcionTexto, { color: color.rojo }]}>{t.grupos.imagen.quitar}</Text>
        </Pressable>
      ) : null}
      {error ? <Text style={e.error} accessibilityLiveRegion="polite">{error}</Text> : null}
      <Text style={e.letrita}>{t.grupos.imagen.letrita}</Text>
    </Hoja>
  );
}

const sombraTexto = Platform.select({ web: { textShadow: "0 1px 8px rgba(0,0,0,.35)" } as object, default: { textShadowColor: "rgba(0,0,0,0.35)", textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } } });

export const estiloPortada = StyleSheet.create({
  nombre: { fontFamily: fuente.titulo, fontSize: 24, color: "#fff", letterSpacing: -0.5, ...sombraTexto },
  sub: { fontFamily: fuente.textoMedio, fontSize: 12, color: "rgba(255,255,255,0.92)", ...sombraTexto },
  boton: { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(12,11,18,0.42)", alignItems: "center", justifyContent: "center" },
});

const e = StyleSheet.create({
  portada: { height: ALTO_PORTADA, borderRadius: radio.tarjeta, overflow: "hidden", justifyContent: "flex-end", backgroundColor: color.tinta,
    shadowColor: "#1E0A32", shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  velo: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(255,255,255,0.32)", alignItems: "center", justifyContent: "center" },
  cambiar: { position: "absolute", top: 10, left: 10, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, height: 28, borderRadius: radio.pildora, backgroundColor: "rgba(12,11,18,0.55)" },
  cambiarRevision: { backgroundColor: "rgba(122,75,0,0.78)" },
  cambiarTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: "#fff" },
  arriba: { position: "absolute", top: 8, right: 8, flexDirection: "row", gap: 6 },
  pie: { paddingHorizontal: 16, paddingBottom: 14, gap: 2 },
  aviso: { borderRadius: 18, padding: 14, gap: 8 },
  avisoRevision: { backgroundColor: "#FDF1DC" },
  avisoNo: { backgroundColor: "#FCE9EA" },
  avisoNeutro: { backgroundColor: color.velo },
  avisoTitulo: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  avisoTexto: { fontFamily: fuente.texto, fontSize: 12.5, lineHeight: 18, color: color.tinta2 },
  renglon: { flexDirection: "row", gap: 8, marginTop: 2 },
  mitad: { flex: 1, minWidth: 0 },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3 },
  nota: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, marginTop: -6 },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  casilla: { borderRadius: 14, overflow: "hidden" },
  casillaPuesta: { borderWidth: 3, borderColor: color.magenta },
  opcion: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, backgroundColor: color.velo },
  opcionPeligro: { backgroundColor: "#FDECEC" },
  opcionTexto: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  opcionNota: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2, marginTop: 2 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta },
  letrita: { fontFamily: fuente.texto, fontSize: 11, lineHeight: 15, color: color.tinta3 },
});
