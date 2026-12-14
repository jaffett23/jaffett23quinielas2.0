/**
 * La ficha de una persona, y desde ella reportar y bloquear (variante A, decidida
 * el 1 de diciembre de 2026).
 *   PersonaProvider → una sola hoja para toda la app; cualquier lista la abre.
 *   Cara            → el Blobatar de una lista, tocable. A quien bloqueaste lo
 *                     pinta como un círculo gris; a Pronos no se le abre ficha.
 *   Ambito          → en qué liga y en qué grupo se está mirando, para que la
 *                     ficha diga su puesto y el reporte lleve dónde se le vio.
 * Los candados (uno abierto por persona, dos al día, ni Pronos ni tú) son de Postgres.
 */
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Hoja } from "@/grupos/Piezas";
import { errorDeAmigos, usePedirAmistad, useQuitarAmistad, useResponderAmistad } from "@/amigos/datos";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar, BlobatarGrande } from "@/ui/Blobatar";
import { Boton } from "@/ui/Boton";
import { Vitrina } from "@/campeones/Vitrina";
import { DETALLE_MIN, errorDeReporte, type FichaPersona, MOTIVOS_PERSONA, type MotivoPersona, useBloquear, useDesbloquear, useEsBloqueado, useFicha, useReportarPersona } from "./datos";

type Donde = { liga: string | null; grupo: string | null };
const SIN_AMBITO: Donde = { liga: null, grupo: null };
const AmbitoCtx = createContext<Donde>(SIN_AMBITO);
const AbrirCtx = createContext<(usuario: string, donde: Donde) => void>(() => {});

/** Abrir la ficha de alguien desde cualquier sitio (el buscador de amigos, por ejemplo). */
export function useAbrirFicha(): (usuario: string, liga?: string | null) => void {
  const abrir = useContext(AbrirCtx);
  return useCallback((usuario, liga) => abrir(usuario, { liga: liga ?? null, grupo: null }), [abrir]);
}

/** La pantalla dice dónde se está: la liga cuya tabla se mira y, si lo hay, el grupo. */
export function Ambito({ liga, grupo, children }: { liga?: string | null; grupo?: string | null; children: ReactNode }) {
  const valor = useMemo(() => ({ liga: liga ?? null, grupo: grupo ?? null }), [liga, grupo]);
  return <AmbitoCtx.Provider value={valor}>{children}</AmbitoCtx.Provider>;
}

/** El motivo, con su radio. La comparten la hoja de una persona y la de un grupo. */
export function Motivos<M extends string>({ lista, valor, alElegir, nombres }: { lista: readonly M[]; valor: M | null; alElegir: (m: M) => void; nombres: Record<M, string> }) {
  return (
    <View style={e.motivos} accessibilityRole="radiogroup" accessibilityLabel={t.persona.porQue}>
      {lista.map((m) => {
        const elegido = valor === m;
        return (
          <Pressable key={m} onPress={() => alElegir(m)} style={[e.motivo, elegido && e.motivoElegido]} accessibilityRole="radio" accessibilityState={{ selected: elegido }} testID={`reporte-motivo-${m}`}>
            <View style={[e.radio, elegido && e.radioElegido]}>{elegido ? <View style={e.radioPunto} /> : null}</View>
            <Text style={e.motivoTexto}>{nombres[m]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** El detalle del reporte: obligatorio con «Otro». */
export function Detalle({ valor, alCambiar, obligatorio }: { valor: string; alCambiar: (v: string) => void; obligatorio: boolean }) {
  const rotulo = obligatorio ? t.persona.detalleOtro : t.persona.detalle;
  return (
    <>
      <Text style={e.etiqueta}>{rotulo}</Text>
      <TextInput value={valor} onChangeText={alCambiar} maxLength={500} multiline style={e.campo} accessibilityLabel={rotulo} testID="reporte-detalle" />
    </>
  );
}
export const detalleVale = (motivo: string | null, detalle: string) => motivo !== "otro" || detalle.trim().length >= DETALLE_MIN;

type Paso = "ficha" | "motivos" | "enviado" | "bloquear";

function Cifra({ valor, rotulo }: { valor: string; rotulo: string }) {
  return <View style={e.cifra}><Text style={e.cifraValor}>{valor}</Text><Text style={e.cifraRotulo} numberOfLines={2}>{rotulo}</Text></View>;
}

function Contenido({ f, donde, alCerrar }: { f: FichaPersona; donde: Donde; alCerrar: () => void }) {
  const [paso, setPaso] = useState<Paso>("ficha");
  const [motivo, setMotivo] = useState<MotivoPersona | null>(null);
  const [detalle, setDetalle] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const reportar = useReportarPersona(), bloquear = useBloquear(), desbloquear = useDesbloquear();
  const pedir = usePedirAmistad(), responder = useResponderAmistad(), quitar = useQuitarAmistad();
  const alFallarAmistad = (err: unknown) => setAviso(errorDeAmigos(err));
  const ir = (p: Paso) => { setAviso(null); setPaso(p); };
  const alFallar = () => setAviso(t.persona.errBloquear);

  if (paso === "motivos") return (
    <>
      <Text style={e.titulo} numberOfLines={1}>{t.persona.reportarA} {f.usuario}</Text>
      <Text style={e.etiqueta}>{t.persona.porQue}</Text>
      <Motivos lista={MOTIVOS_PERSONA} valor={motivo} alElegir={(m) => { setMotivo(m); setAviso(null); }} nombres={t.persona.motivo} />
      <Detalle valor={detalle} alCambiar={setDetalle} obligatorio={motivo === "otro"} />
      <Text style={e.nota}>{t.persona.notaReporte}</Text>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="reporte-error">{aviso}</Text> : null}
      <View style={e.renglon}>
        <View style={e.mitad}><Boton papel="claro" texto={t.persona.atras} alPulsar={() => ir("ficha")} /></View>
        <View style={e.mitad}>
          <Boton papel="oscuro" texto={t.persona.enviar} deshabilitado={!motivo || !detalleVale(motivo, detalle)} ocupado={reportar.isPending} testID="reporte-enviar"
            alPulsar={() => motivo && reportar.mutate({ usuario: f.usuario, motivo, detalle: detalle.trim(), grupo: donde.grupo }, { onSuccess: () => ir("enviado"), onError: (err) => setAviso(errorDeReporte(err)) })} />
        </View>
      </View>
    </>
  );

  if (paso === "enviado") return (
    <>
      <Text style={e.titulo}>{t.persona.enviadoTitulo}</Text>
      <Text style={e.nota} testID="reporte-enviado">{t.persona.enviado}</Text>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
      <View style={e.renglon}>
        {f.bloqueado ? null : <View style={e.mitad}><Boton papel="claro" texto={`${t.persona.tambienBloquear} ${f.usuario}`} ocupado={bloquear.isPending} alPulsar={() => bloquear.mutate(f.usuario, { onSuccess: alCerrar, onError: alFallar })} testID="reporte-y-bloquear" /></View>}
        <View style={e.mitad}><Boton papel="oscuro" texto={t.persona.cerrar} alPulsar={alCerrar} testID="reporte-cerrar" /></View>
      </View>
    </>
  );

  if (paso === "bloquear") return (
    <>
      <Text style={e.titulo} numberOfLines={2}>{t.persona.bloquearA} {f.usuario}?</Text>
      <Text style={e.nota}>{t.persona.bloquearNota}</Text>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
      <View style={e.renglon}>
        <View style={e.mitad}><Boton papel="claro" texto={t.persona.cancelar} alPulsar={() => ir("ficha")} /></View>
        <View style={e.mitad}><Boton papel="oscuro" texto={t.persona.bloquear} ocupado={bloquear.isPending} alPulsar={() => bloquear.mutate(f.usuario, { onSuccess: alCerrar, onError: alFallar })} testID="bloquear-confirmar" /></View>
      </View>
    </>
  );

  return (
    <>
      <View style={e.cabeza}>
        <BlobatarGrande usuario={f.usuario} semilla={f.semilla} puestos={f.puestos} tamano={88} />
        <View style={e.cabezaTexto}>
          <Text style={e.titulo} numberOfLines={1} testID="ficha-usuario">{f.usuario}</Text>
          {f.liga ? <Text style={e.nota} numberOfLines={1}>{f.liga}</Text> : null}
        </View>
      </View>
      {f.liga ? (
        <View style={e.cifras}>
          <Cifra valor={f.puesto ? `${f.puesto}.º` : "—"} rotulo={f.puesto ? `${t.persona.enSuPais} ${f.jugadores}` : t.persona.sinPuesto} />
          <Cifra valor={String(f.puntos)} rotulo={t.persona.puntos} />
          <Cifra valor={String(f.exactos)} rotulo={t.persona.exactos} />
        </View>
      ) : null}
      {f.bloqueado || f.es_ia ? null : <Vitrina usuario={f.usuario} conRotulo={false} />}
      {f.bloqueado ? <Text style={e.estado} testID="ficha-bloqueado">{t.persona.loBloqueaste}</Text> : null}
      {f.reportado ? <Text style={e.estado} testID="ficha-reportado">{t.persona.yaReportado}</Text> : null}
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
      {f.soy_yo || f.es_ia || f.bloqueado ? null
        : f.amistad === "amigos" ? <Text style={e.estado} testID="ficha-amigos">{t.amigos.sonAmigos}</Text>
        : f.amistad === "enviada" ? <Boton papel="claro" texto={`${t.amigos.solicitudEnviada} · ${t.amigos.cancelar}`} ocupado={quitar.isPending} alPulsar={() => quitar.mutate(f.usuario, { onError: alFallarAmistad })} testID="ficha-cancelar-solicitud" />
        : f.amistad === "recibida" ? (
          <View style={e.renglon}>
            <View style={e.mitad}><Boton papel="claro" texto={t.amigos.rechazar} ocupado={responder.isPending} alPulsar={() => responder.mutate({ usuario: f.usuario, aceptar: false }, { onError: alFallarAmistad })} testID="ficha-rechazar" /></View>
            <View style={e.mitad}><Boton texto={t.amigos.aceptar} ocupado={responder.isPending} alPulsar={() => responder.mutate({ usuario: f.usuario, aceptar: true }, { onError: alFallarAmistad })} testID="ficha-aceptar" /></View>
          </View>
        ) : <Boton texto={t.amigos.agregarAmigo} ocupado={pedir.isPending} alPulsar={() => pedir.mutate(f.usuario, { onSuccess: () => setAviso(null), onError: alFallarAmistad })} testID="ficha-agregar" />}
      {f.soy_yo || f.es_ia ? null : (
        <View style={e.renglon}>
          <View style={e.mitad}><Boton papel="claro" texto={t.persona.reportar} deshabilitado={f.reportado} alPulsar={() => ir("motivos")} testID="ficha-reportar" /></View>
          <View style={e.mitad}>
            {f.bloqueado
              ? <Boton papel="claro" texto={t.persona.desbloquear} ocupado={desbloquear.isPending} alPulsar={() => desbloquear.mutate(f.usuario, { onError: alFallar })} testID="ficha-desbloquear" />
              : <Boton papel="oscuro" texto={t.persona.bloquear} alPulsar={() => ir("bloquear")} testID="ficha-bloquear" />}
          </View>
        </View>
      )}
    </>
  );
}

export function PersonaProvider({ children }: { children: ReactNode }) {
  const [abierta, setAbierta] = useState<{ usuario: string; donde: Donde } | null>(null);
  const abrir = useCallback((usuario: string, donde: Donde) => setAbierta({ usuario, donde }), []);
  const cerrar = () => setAbierta(null);
  const ficha = useFicha(abierta?.usuario ?? null, abierta?.donde.liga ?? null);
  return (
    <AbrirCtx.Provider value={abrir}>
      {children}
      <Hoja visible={!!abierta} alCerrar={cerrar} testID="hoja-persona">
        {abierta && ficha.data ? <Contenido key={abierta.usuario} f={ficha.data} donde={abierta.donde} alCerrar={cerrar} />
          : ficha.isError || (abierta && ficha.data === null) ? <Text style={e.nota}>{t.aviso.sinConexion}</Text>
          : <ActivityIndicator color={color.magenta} style={{ marginVertical: 30 }} />}
      </Hoja>
    </AbrirCtx.Provider>
  );
}

type PropsCara = { usuario: string; semilla?: number | null; esIa?: boolean; tamano?: number; sinToque?: boolean };
/** El Blobatar de una lista. Tocarlo abre la ficha; el área de toque llega a 44 aunque el dibujo sea chico. */
export function Cara({ usuario, semilla, esIa, tamano = 24, sinToque }: PropsCara) {
  const abrir = useContext(AbrirCtx), donde = useContext(AmbitoCtx);
  const bloqueado = useEsBloqueado()(usuario);
  if (esIa) return <Blobatar usuario={usuario} esIa tamano={tamano} />;
  const dibujo = bloqueado ? (
    <View testID="cara-bloqueada">
      <Svg width={tamano} height={tamano} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={11} fill="#E4E1EA" />
        <Circle cx={12} cy={12} r={6.2} fill="none" stroke={color.tinta3} strokeWidth={1.8} /><Path d="M7.700 7.700l8.600 8.600" stroke={color.tinta3} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    </View>
  ) : <Blobatar usuario={usuario} semilla={semilla} tamano={tamano} />;
  // Dentro de otro botón (la tarjeta de En vivo) no se anida uno más.
  if (sinToque) return dibujo;
  const holgura = Math.max(0, Math.ceil((44 - tamano) / 2));
  return (
    <Pressable onPress={() => abrir(usuario, donde)} hitSlop={holgura} accessibilityRole="button" accessibilityLabel={`${t.persona.abrirFicha} ${bloqueado ? t.persona.bloqueado : usuario}`} testID={`cara-${usuario}`}>
      {dibujo}
    </Pressable>
  );
}

const e = StyleSheet.create({
  cabeza: { flexDirection: "row", alignItems: "center", gap: 14 },
  cabezaTexto: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3, flexShrink: 1 },
  cifras: { flexDirection: "row", gap: 8 },
  cifra: { flex: 1, minWidth: 0, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 14, backgroundColor: color.velo, gap: 2 },
  cifraValor: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, fontVariant: ["tabular-nums"] },
  cifraRotulo: { fontFamily: fuente.texto, fontSize: 11, color: color.tinta2 },
  estado: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta2 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3, marginTop: 4 },
  motivos: { gap: 6 },
  motivo: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff" },
  motivoElegido: { borderColor: color.tinta, backgroundColor: "#F4F2F8" },
  motivoTexto: { fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta, flex: 1 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: color.tinta3, alignItems: "center", justifyContent: "center" },
  radioElegido: { borderColor: color.tinta },
  radioPunto: { width: 9, height: 9, borderRadius: 5, backgroundColor: color.tinta },
  nota: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, lineHeight: 18 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  mitad: { flex: 1, minWidth: 0 },
  campo: { minHeight: 70, borderRadius: radio.campo, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff", padding: 12, fontFamily: fuente.textoMedio, fontSize: 16, color: color.tinta, textAlignVertical: "top" },
});
