/**
 * Las tres hojas de la pestaña Grupos: crear por pasos (liga y juego; nombre y
 * quién entra; el código para compartir), entrar con código y explorar los
 * grupos públicos.
 */
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Segmento } from "@/ui/Segmento";
import { buscarPorCodigo, compartir, type DificultadUep, type EleccionUep, type Juego, useCrearGrupo, useGruposPublicos, useLigasParaGrupo, useTemporadasParaGrupo, useUnirse, type VistaGrupo } from "./datos";
import { ComoSeJuega, ContadorVidas, estiloCrearUep, nombreEdicion, PastillasUep, TarjetasTemporada } from "./CrearUep";
import { CaraGrupo, FondoGrupo } from "./Cara";
import { Hoja } from "./Piezas";
import { useFuncion } from "@/ui/funciones";
import { textoInvitacion } from "./enlace";

const juegoTexto = (j: Juego) => (j === "ultimo_en_pie" ? t.home.ultimoEnPie : t.grupos.quiniela);
const falla = (err: unknown, mapa: Record<string, string>) => {
  const m = String((err as { message?: string })?.message ?? "");
  return mapa[Object.keys(mapa).find((k) => m.includes(k)) ?? ""] ?? t.aviso.algoFallo;
};

function Chips<T extends string | number>({ opciones, valor, alElegir }: { opciones: { valor: T; rotulo: string; apagada?: boolean }[]; valor: T | null; alElegir: (v: T) => void }) {
  return (
    <View style={e.chips}>
      {opciones.map((o) => (
        <Pressable key={String(o.valor)} disabled={o.apagada} onPress={() => alElegir(o.valor)} style={[e.chip, o.valor === valor && e.chipActivo, o.apagada && e.apagado]}
          accessibilityRole="button" accessibilityState={{ selected: o.valor === valor, disabled: !!o.apagada }} testID={`chip-${o.valor}`}>
          <Text style={[e.chipTexto, o.valor === valor && e.chipTextoActivo]}>{o.rotulo}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ── Crear, por pasos ───────────────────────────────────────────────────────
// Quiniela: liga y juego · nombre · código. Último en pie (artefacto 55, 11 dic 2026) suma la
// temporada al primer paso (tarjetas con cuenta regresiva) y un paso «¿Cómo se juega?».

type PasoCrear = "liga" | "como" | "nombre" | "codigo";

export function CrearGrupo({ visible, alCerrar, alAbrirGrupo }: { visible: boolean; alCerrar: () => void; alAbrirGrupo: (id: string) => void }) {
  const [paso, setPaso] = useState<PasoCrear>("liga");
  const [liga, setLiga] = useState<string | null>(null);
  const [juego, setJuego] = useState<Juego>("quiniela");
  const [temporada, setTemporada] = useState<number | null>(null);
  const [arranca, setArranca] = useState<number | null>(null);
  const [como, setComo] = useState<{ eleccion: EleccionUep; dificultad: DificultadUep }>({ eleccion: "general", dificultad: "normal" });
  const [vidas, setVidas] = useState(5);
  const [nombre, setNombre] = useState("");
  const [publico, setPublico] = useState<"privado" | "publico">("privado");
  const [aviso, setAviso] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [creado, setCreado] = useState<{ id: string; codigo: string } | null>(null);
  const ligas = useLigasParaGrupo();
  const crear = useCrearGrupo();
  const elegida = ligas.data?.find((l) => l.clave === liga) ?? null;
  const uepAbierto = useFuncion("ultimo_en_pie").activa;
  const conUep = uepAbierto && !!elegida?.modalidades.includes("ultimo_en_pie");
  const esUep = juego === "ultimo_en_pie" && conUep;
  const temporadas = useTemporadasParaGrupo(liga, visible && esUep);
  const opciones = temporadas.data ?? [];
  // Sin elegir, la primera que se ofrece: la en curso si hay, si no la siguiente.
  const iTemporada = temporada != null && temporada < opciones.length ? temporada : opciones.length > 0 ? 0 : null;
  const opcion = iTemporada != null ? opciones[iTemporada]! : null;
  const enCurso = opcion?.tipo === "en_curso";
  const arranqueElegido = enCurso ? (arranca ?? opcion.arranques[0]?.id ?? null) : null;
  const listoLiga = !!liga && (!esUep || (!!opcion && (!enCurso || arranqueElegido != null)));
  const nombreListo = nombre.trim().length >= 3;
  const pasos: PasoCrear[] = esUep ? ["liga", "como", "nombre", "codigo"] : ["liga", "nombre", "codigo"];
  const n = pasos.indexOf(paso) + 1;

  const cerrar = () => {
    alCerrar(); setPaso("liga"); setLiga(null); setJuego("quiniela"); setTemporada(null); setArranca(null); setComo({ eleccion: "general", dificultad: "normal" }); setVidas(5);
    setNombre(""); setPublico("privado"); setAviso(null); setCreado(null); setCopiado(false);
  };
  const alCrear = () => {
    if (!liga) return;
    setAviso(null);
    crear.mutate({
      nombre: nombre.trim(), liga, juego: esUep ? "ultimo_en_pie" : "quiniela", publico: publico === "publico",
      arranca: esUep && enCurso ? arranqueElegido : null,
      temporada: esUep && !enCurso ? opcion?.temporada_id ?? null : null, edicion: esUep && !enCurso ? opcion?.edicion ?? null : null,
      eleccion: esUep ? como.eleccion : "general", dificultad: esUep ? como.dificultad : "normal", vidas: esUep ? vidas : 5,
    }, {
      onSuccess: (r) => { setCreado(r); setPaso("codigo"); },
      onError: (err) => setAviso(falla(err, {
        nombre_invalido: t.grupos.errNombre, arranque_invalido: t.grupos.errArranque, modalidad_no_disponible: t.grupos.errJuego, uep_cerrado: t.home.uepPronto,
        temporada_invalida: t.gruposUep.errTemporada, reglas_invalidas: t.gruposUep.errReglas, vidas_invalidas: t.gruposUep.errVidas,
      })),
    });
  };
  const resumen = esUep && opcion ? [elegida?.nombre, nombreEdicion(opcion), t.home.ultimoEnPie] : [elegida?.nombre, t.grupos.quiniela];

  return (
    <Hoja visible={visible} alCerrar={cerrar} testID="hoja-crear">
      <View style={e.pasos}>{pasos.map((p, i) => <View key={p} style={[e.pasoPunto, i < n && e.pasoHecho]} />)}</View>
      {paso === "liga" ? (
        <>
          <ScrollView style={e.rueda} contentContainerStyle={e.ruedaDentro} showsVerticalScrollIndicator={false}>
          <Text style={e.titulo}>{t.grupos.pasoLiga}</Text>
          <Text style={e.etiqueta}>{t.grupos.liga}</Text>
          {ligas.isPending ? <ActivityIndicator color={color.magenta} /> : <Chips opciones={(ligas.data ?? []).map((l) => ({ valor: l.clave, rotulo: l.nombre }))} valor={liga} alElegir={(v) => { setLiga(v); setTemporada(null); setArranca(null); }} />}
          <Text style={e.etiqueta}>{t.grupos.juego}</Text>
          <Chips<Juego> opciones={[{ valor: "quiniela", rotulo: t.grupos.quiniela }, { valor: "ultimo_en_pie", rotulo: t.home.ultimoEnPie, apagada: !uepAbierto || (!!elegida && !conUep) }]} valor={esUep ? "ultimo_en_pie" : "quiniela"} alElegir={setJuego} />
          {!uepAbierto ? <Text style={e.nota}>{t.home.ultimoEnPie} · {t.home.uepPronto}</Text> : elegida && !conUep ? <Text style={e.nota}>{elegida.nombre} {t.grupos.sinUep}</Text> : null}
          {esUep ? (
            <>
              <Text style={e.etiqueta}>{t.gruposUep.temporada}</Text>
              {temporadas.isPending ? <ActivityIndicator color={color.magenta} />
                : opciones.length === 0 ? <Text style={e.nota} testID="crear-sin-temporada">{t.gruposUep.sinTemporadas}</Text>
                : <TarjetasTemporada opciones={opciones} valor={iTemporada} alElegir={(i) => { setTemporada(i); setArranca(null); }} />}
              {enCurso ? (
                <>
                  <Text style={e.etiqueta}>{t.grupos.arrancaEn}</Text>
                  {opcion.arranques.length === 0 ? <Text style={e.error}>{t.grupos.sinArranques}</Text>
                    : <Chips opciones={opcion.arranques.map((a, i) => ({ valor: a.id, rotulo: i === 0 ? `${a.nombre} · ${t.grupos.laSiguiente}` : a.nombre }))} valor={arranqueElegido} alElegir={setArranca} />}
                  <Text style={e.nota}>{t.grupos.arrancaNota}</Text>
                </>
              ) : opcion ? <Text style={e.nota}>{t.gruposUep.arrancaPrimera}</Text> : null}
            </>
          ) : null}
          </ScrollView>
          <Boton texto={t.acceso.siguiente} alPulsar={() => setPaso(esUep ? "como" : "nombre")} deshabilitado={!listoLiga} testID="crear-siguiente" />
        </>
      ) : paso === "como" ? (
        <>
          <ScrollView style={e.rueda} contentContainerStyle={e.ruedaDentro} showsVerticalScrollIndicator={false}>
          <View style={e.contexto}>{resumen.filter(Boolean).map((r) => <View key={r} style={estiloCrearUep.pild}><Text style={estiloCrearUep.pildTexto}>{r}</Text></View>)}</View>
          <Text style={e.titulo}>{t.gruposUep.pasoJuego}</Text>
          <ComoSeJuega eleccion={como.eleccion} dificultad={como.dificultad} alCambiar={setComo} />
          <Text style={e.nota}>{t.gruposUep.fijo}</Text>
          <Text style={e.etiqueta}>{t.gruposUep.vidas}</Text>
          <ContadorVidas valor={vidas} alCambiar={setVidas} />
          <Text style={e.nota}>{t.gruposUep.vidasHastaArranque}</Text>
          </ScrollView>
          <View style={e.dos}>
            <View style={e.mitad}><Boton papel="claro" texto={t.acceso.atras} alPulsar={() => setPaso("liga")} /></View>
            <View style={e.mitad}><Boton texto={t.acceso.siguiente} alPulsar={() => setPaso("nombre")} testID="como-siguiente" /></View>
          </View>
        </>
      ) : paso === "nombre" ? (
        <>
          <Text style={e.titulo}>{t.grupos.pasoNombre}</Text>
          <Text style={e.etiqueta}>{t.grupos.nombre}</Text>
          <TextInput value={nombre} onChangeText={setNombre} maxLength={40} placeholder={t.grupos.nombreAyuda} placeholderTextColor={color.tinta3} style={e.campo} autoCorrect={false} accessibilityLabel={t.grupos.nombre} testID="crear-nombre" />
          <Text style={e.etiqueta}>{t.grupos.quienEntra}</Text>
          <Segmento<"privado" | "publico"> opciones={[["privado", t.grupos.privado], ["publico", t.grupos.publico]]} valor={publico} alCambiar={setPublico} />
          <Text style={e.nota}>{publico === "publico" ? t.grupos.publicoNota : t.grupos.privadoNota}</Text>
          {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
          <View style={e.dos}>
            <View style={e.mitad}><Boton papel="claro" texto={t.acceso.atras} alPulsar={() => setPaso(esUep ? "como" : "liga")} /></View>
            <View style={e.mitad}><Boton texto={t.grupos.crearGrupo} alPulsar={alCrear} ocupado={crear.isPending} deshabilitado={!nombreListo} testID="crear-confirmar" /></View>
          </View>
        </>
      ) : creado ? (
        <>
          <Text style={e.titulo}>{nombre.trim()}</Text>
          <Text style={e.nota}>{resumen.filter(Boolean).join(" · ")} · {publico === "publico" ? t.grupos.publico.toLowerCase() : t.grupos.privado.toLowerCase()}</Text>
          {esUep && (como.eleccion === "propia" || como.dificultad === "dificil" || vidas !== 5) ? <View style={e.contexto}><PastillasUep eleccion={como.eleccion} dificultad={como.dificultad} vidas={vidas} /></View> : null}
          <View style={e.codigoCaja}><Text style={e.codigoRotulo}>{t.grupos.codigoDelGrupo}</Text><Text style={e.codigo} selectable testID="crear-codigo">{creado.codigo}</Text></View>
          <Boton texto={copiado ? t.grupos.copiado : t.grupos.compartirCodigo} alPulsar={() => void compartir(textoInvitacion(nombre.trim(), creado.codigo)).then(setCopiado)} testID="crear-compartir" />
          <Boton papel="claro" texto={t.grupos.irAlGrupo} alPulsar={() => { const id = creado.id; cerrar(); alAbrirGrupo(id); }} testID="crear-ir" />
        </>
      ) : null}
    </Hoja>
  );
}

// ── Entrar con código ──────────────────────────────────────────────────────

export function EntrarConCodigo({ visible, alCerrar, alAbrirGrupo, codigoInicial = null }: { visible: boolean; alCerrar: () => void; alAbrirGrupo: (id: string) => void; codigoInicial?: string | null }) {
  const [codigo, setCodigo] = useState("");
  const [vista, setVista] = useState<VistaGrupo | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const unirse = useUnirse();
  const cerrar = () => { alCerrar(); setCodigo(""); setVista(null); setAviso(null); };
  const lleno = !!vista && vista.miembros >= 100;

  const buscar = async (c: string) => {
    setAviso(null); setVista(null);
    if (c.length !== 8) return;
    setBuscando(true);
    try { const g = await buscarPorCodigo(c); if (g) setVista(g); else setAviso(t.grupos.errCodigo); }
    catch { setAviso(t.aviso.sinConexion); }
    finally { setBuscando(false); }
  };
  // Desde el enlace de un grupo: la hoja abre con el código puesto y el grupo ya buscado.
  useEffect(() => {
    if (!visible || !codigoInicial) return;
    setCodigo(codigoInicial); void buscar(codigoInicial);
  }, [visible, codigoInicial]);
  const entrar = () => unirse.mutate({ codigo }, {
    onSuccess: (id) => { cerrar(); alAbrirGrupo(id); },
    onError: (err) => setAviso(falla(err, { grupo_lleno: t.grupos.errLleno, grupo_no_encontrado: t.grupos.errCodigo, vetado: t.grupos.errVetado })),
  });

  return (
    <Hoja visible={visible} alCerrar={cerrar} testID="hoja-codigo">
      <Text style={e.titulo}>{t.grupos.entrarConCodigo}</Text>
      <Text style={e.etiqueta}>{t.grupos.codigoAyuda}</Text>
      <TextInput value={codigo} onChangeText={(v) => { const c = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); setCodigo(c); void buscar(c); }} maxLength={8} autoCapitalize="characters" autoCorrect={false}
        placeholder="········" placeholderTextColor={color.tinta3} style={[e.campo, e.campoCodigo]} accessibilityLabel={t.grupos.codigoAyuda} testID="codigo-campo" />
      {buscando ? <ActivityIndicator color={color.magenta} /> : null}
      {vista ? (
        <>
          <View style={e.vista}>
            <CaraGrupo g={vista} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={e.vistaNombre} numberOfLines={1}>{vista.nombre}</Text>
              <Text style={e.nota} numberOfLines={2}>{vista.liga} · {juegoTexto(vista.modalidad)} · {vista.miembros} {t.uep.de} 100 · {t.grupos.administra} {vista.admin}</Text>
            </View>
          </View>
          {vista.ya_soy ? <Text style={e.nota}>{t.grupos.yaEres}</Text> : vista.vetado ? <Text style={e.error} testID="codigo-vetado">{t.grupos.errVetado}</Text> : lleno ? <Text style={e.error}>{t.grupos.errLleno}</Text> : !vista.juego_la_liga ? <Text style={e.nota}>{t.grupos.agregaLiga} {vista.liga} {t.grupos.aTusLigas}</Text> : null}
          {vista.ya_soy
            ? <Boton texto={t.grupos.irAlGrupo} alPulsar={() => { const id = vista.id; cerrar(); alAbrirGrupo(id); }} />
            : <Boton texto={t.grupos.entrarAlGrupo} alPulsar={entrar} ocupado={unirse.isPending} deshabilitado={lleno || vista.vetado} testID="codigo-entrar" />}
        </>
      ) : null}
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="codigo-error">{aviso}</Text> : null}
    </Hoja>
  );
}

// ── Explorar públicos ──────────────────────────────────────────────────────

export function ListaPublicos({ alAbrirGrupo, activa }: { alAbrirGrupo: (id: string) => void; activa: boolean }) {
  const publicos = useGruposPublicos(activa);
  const unirse = useUnirse();
  const [aviso, setAviso] = useState<string | null>(null);
  if (publicos.isPending) return <ActivityIndicator color={color.magenta} style={{ marginVertical: 16 }} />;
  if ((publicos.data ?? []).length === 0) return <Text style={e.nota}>{t.grupos.sinPublicos}</Text>;
  return (
    <View style={{ gap: 8 }}>
      {aviso ? <Text style={e.error}>{aviso}</Text> : null}
      <View style={e.catalogo}>
      {(publicos.data ?? []).map((g) => (
        // Variante B (031): cada grupo público es una tarjeta con su imagen arriba.
        <View key={g.id} style={e.tarjeta} testID={`publico-${g.id}`}>
          <Pressable onPress={() => alAbrirGrupo(g.id)} accessibilityRole="button" accessibilityLabel={g.nombre}>
            <View style={e.tarjetaImagen}><FondoGrupo g={g} siglaGrande={34} /></View>
          </Pressable>
          <View style={e.tarjetaTexto}>
            <Text style={e.tarjetaNombre} numberOfLines={1}>{g.nombre}</Text>
            <Text style={e.tarjetaNota} numberOfLines={1}>{g.liga} · {juegoTexto(g.modalidad)}</Text>
            {g.modalidad === "ultimo_en_pie" && (g.uep_eleccion === "propia" || g.uep_dificultad === "dificil" || g.en_espera || (g.uep_vidas ?? 5) !== 5)
              ? <View style={e.contexto}><PastillasUep eleccion={g.uep_eleccion} dificultad={g.uep_dificultad} temporada={g.temporada} enEspera={g.en_espera} vidas={g.uep_vidas} /></View> : null}
            <View style={e.tarjetaPie}>
              <Text style={e.tarjetaNota}>{g.miembros} {t.uep.de} 100</Text>
              <Pressable style={e.entrar} accessibilityRole="button" accessibilityLabel={`${t.grupos.entrar}: ${g.nombre}`} onPress={() => unirse.mutate({ grupo: g.id }, { onSuccess: (id) => alAbrirGrupo(id), onError: (err) => setAviso(falla(err, { grupo_lleno: t.grupos.errLleno })) })}>
                <Text style={e.entrarTexto}>{t.grupos.entrar}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ))}
      </View>
    </View>
  );
}

export function Explorar({ visible, alCerrar, alAbrirGrupo }: { visible: boolean; alCerrar: () => void; alAbrirGrupo: (id: string) => void }) {
  return (
    <Hoja visible={visible} alCerrar={alCerrar} testID="hoja-explorar">
      <Text style={e.titulo}>{t.grupos.publicos}</Text>
      <ScrollView showsVerticalScrollIndicator={false}><ListaPublicos activa={visible} alAbrirGrupo={(id) => { alCerrar(); alAbrirGrupo(id); }} /></ScrollView>
    </Hoja>
  );
}

const e = StyleSheet.create({
  pasos: { flexDirection: "row", gap: 6, alignSelf: "center" },
  pasoPunto: { width: 26, height: 4, borderRadius: 2, backgroundColor: color.linea },
  pasoHecho: { backgroundColor: color.magenta },
  titulo: { fontFamily: fuente.titulo, fontSize: 21, color: color.tinta, letterSpacing: -0.3 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3, marginBottom: -4 },
  nota: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 13, height: 36, borderRadius: radio.pildora, backgroundColor: color.velo, justifyContent: "center" },
  chipActivo: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta },
  chipTextoActivo: { color: "#fff" },
  apagado: { opacity: 0.35 },
  campo: { height: 48, borderRadius: radio.campo, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff", paddingHorizontal: 14, fontFamily: fuente.textoMedio, fontSize: 16, color: color.tinta },
  campoCodigo: { fontFamily: fuente.titulo, fontSize: 24, letterSpacing: 6, textAlign: "center" },
  dos: { flexDirection: "row", gap: 8 },
  contexto: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  // Con Último en pie el primer paso crece (tarjetas y arranques): rueda dentro de la hoja.
  rueda: { flexGrow: 0, flexShrink: 1 },
  ruedaDentro: { gap: 12 },
  mitad: { flex: 1 },
  codigoCaja: { alignItems: "center", gap: 2, paddingVertical: 16, borderRadius: 18, backgroundColor: color.velo },
  codigoRotulo: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  codigo: { fontFamily: fuente.titulo, fontSize: 30, letterSpacing: 5, color: color.tinta },
  vista: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, backgroundColor: color.velo },
  vistaNombre: { fontFamily: fuente.titulo, fontSize: 15.5, color: color.tinta },
  catalogo: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tarjeta: { width: "48%", flexGrow: 1, borderRadius: 18, overflow: "hidden", backgroundColor: "#fff", borderWidth: 1, borderColor: color.linea },
  tarjetaImagen: { height: 74, overflow: "hidden" },
  tarjetaTexto: { padding: 10, gap: 2 },
  tarjetaNombre: { fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  tarjetaNota: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  tarjetaPie: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 6 },
  entrar: { paddingHorizontal: 12, height: 30, borderRadius: radio.boton, backgroundColor: color.magenta, justifyContent: "center" },
  entrarTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: "#fff" },
});
