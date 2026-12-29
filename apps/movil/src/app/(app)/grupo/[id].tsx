/**
 * JAFFETT23 · Dentro de un grupo · pestañas Tabla · Jornada · Miembros
 * ---------------------------------------------------------------------------
 * Arriba, la portada del grupo (031) y debajo su código para copiar. Con partidos en juego abre en
 * «Jornada». En un grupo de Último en pie, «Tabla» son las vidas contadas desde
 * que arrancó el grupo y «Jornada», lo que eligió cada quien; con elección propia, la parrilla para
 * elegir va arriba de todo.
 */
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { compartir, useFavorito, useGrupo, useGrupoJornada, useGrupoPozo, useGrupoTabla, useGrupoUep, useUnirse } from "@/grupos/datos";
import { Miembros, puntosEnVivo, TablaJornada, TablaTemporada } from "@/grupos/Interior";
import { celdaPozo, FranjaPozo, HojaPozo, notaPozo, PildoraPozo, vistaPozo } from "@/grupos/Pozo";
import { ParrillaUep } from "@/grupos/ParrillaUep";
import { Marca } from "@/grupos/Piezas";
import { estiloPortada, PortadaGrupo } from "@/grupos/Portada";
import { estiloCrearUep, nombreEdicion, PastillasUep, textoCuenta } from "@/grupos/CrearUep";
import type { Grupo } from "@/grupos/datos";
import { Corazones } from "@/ui/Corazones";
import { useAhora } from "@/ui/reloj";
import { BarraJornadas } from "@/liga/BarraJornadas";
import { useMisPuntos } from "@/liga/datos";
import { useMenuGrupo } from "@/uep/datos-jornadas";
import { Ambito } from "@/persona/Persona";
import { ConSello } from "@/campeones/datos";
import { ReportarGrupo } from "@/persona/ReportarGrupo";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { EnPie } from "@/uep/EnPie";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import { useJalar } from "@/ui/recarga";
import { textoInvitacion } from "@/grupos/enlace";

type Pestana = "tabla" | "jornada" | "miembros";

export default function GrupoPantalla() {
  const { id, desde } = useLocalSearchParams<{ id: string; desde?: string }>();
  return <Pantalla key={id} id={id} aInicio={desde === "inicio"} />;
}

/** `aInicio`: se abrió desde el paso 3 de quien llega, y al cerrar se vuelve ahí. */
function Pantalla({ id, aInicio }: { id: string; aInicio: boolean }) {
  const router = useRouter();
  const consultas = useQueryClient();
  const rollo = useRef<ComponentRef<typeof ScrollView>>(null), rodado = useRef(0), altoParrilla = useRef(0);
  const traerParrilla = () => { if (rodado.current > altoParrilla.current) rollo.current?.scrollTo({ y: altoParrilla.current, animated: true }); };
  const margen = useSafeAreaInsets();
  const grupo = useGrupo(id);
  const g = grupo.data;
  const [elegida, setElegida] = useState<Pestana | null>(null);
  const [jornadaElegida, setJornadaElegida] = useState<number | null>(null);
  const [copiado, setCopiado] = useState(false);
  const uep = g?.modalidad === "ultimo_en_pie";
  const jornadaId = jornadaElegida ?? g?.en_curso ?? null;
  const tabla = useGrupoTabla(id, !!g && !uep);
  const jornada = useGrupoJornada(id, jornadaId, !!g && !uep);
  const enPie = useGrupoUep(id, null, !!g && uep);
  const enPieJornada = useGrupoUep(id, jornadaId, !!g && uep && jornadaId != null);
  const misPuntos = useMisPuntos(uep ? undefined : g?.jornadas, g?.en_curso);
  const menuUep = useMenuGrupo(g);
  // El Pozo Social es de la jornada que se está mirando, y solo de los grupos de quiniela.
  const pozo = useGrupoPozo(id, jornadaId, !!g && !uep);
  const [hojaPozo, setHojaPozo] = useState(false);
  const unirse = useUnirse();
  const favorito = useFavorito();
  // Con algo en juego, lo que se viene a ver es la jornada.
  const enJuego = !!jornada.data?.partidos.some((p) => p.estatus === "en_curso");
  const pestana: Pestana = elegida ?? (enJuego ? "jornada" : "tabla");
  const recargar = () => Promise.all([grupo.refetch(), tabla.refetch(), jornada.refetch(), misPuntos.refetch(), pozo.refetch(), enPie.refetch(), enPieJornada.refetch(), g ? consultas.refetchQueries({ queryKey: ["uep", g.liga_clave], type: "active" }) : null]);
  const volver = () => router.navigate(aInicio ? "/" : "/grupos");

  const jalar = useJalar(() => recargar());
  if (grupo.isPending) return <View style={e.pantalla}><Luces /><ActivityIndicator color={color.magenta} style={{ marginTop: margen.top + 80 }} /></View>;
  if (!g) return (
    <View style={e.pantalla}><Luces />
      <View style={[e.sinGrupo, { marginTop: margen.top + 80 }]}><Text style={e.vacio}>{grupo.isError ? t.aviso.sinConexion : t.grupos.noExiste}</Text><Boton papel="claro" texto={aInicio ? t.nav.home : t.nav.grupos} alPulsar={volver} /></View>
    </View>
  );

  // Con elección propia se elige aquí mismo (artefacto 87 · B): primero la parrilla y luego lo demás.
  const eligeAqui = uep && g.uep_eleccion === "propia" && !g.en_espera && g.soy_miembro;
  const humanos = g.miembros.filter((m) => !m.es_ia).length;
  const vPozo = vistaPozo(pozo.data, puntosEnVivo(jornada.data));
  const abrirPozo = () => setHojaPozo(true);
  return (
    <Ambito liga={g.liga_clave} grupo={g.id}>
    <ConSello liga={uep ? null : g.liga_clave} grupo={g.id}>
    <View style={e.pantalla}>
      <Luces />
      <ScrollView ref={rollo} onScroll={(ev) => { rodado.current = ev.nativeEvent.contentOffset.y; }} scrollEventThrottle={64}
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      >
        <View style={e.columna}>
          <PortadaGrupo g={g} soyAdmin={g.soy_admin}
            arriba={<>
              <ReportarGrupo grupo={g.id} nombre={g.nombre} claro />
              <Pressable onPress={volver} hitSlop={12} style={estiloPortada.boton} accessibilityRole="button" accessibilityLabel={t.grupos.volver} testID="grupo-cerrar">
                <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke="#fff" strokeWidth={2} strokeLinecap="round" /></Svg>
              </Pressable>
            </>}
            abajo={<>
              <Text style={estiloPortada.nombre} numberOfLines={1}>{g.nombre}</Text>
              <Text style={estiloPortada.sub} numberOfLines={2}>{g.liga} · {uep ? t.home.ultimoEnPie : t.grupos.quiniela}{uep && g.arranca ? ` · ${t.grupos.arranco} ${g.arranca.nombre}` : ""} · {humanos} {humanos === 1 ? t.grupos.miembro : t.grupos.miembros} · {g.publico ? t.grupos.publico.toLowerCase() : t.grupos.privado.toLowerCase()}</Text>
            </>} />
          {eligeAqui ? <View style={e.parrilla} onLayout={(ev) => { altoParrilla.current = ev.nativeEvent.layout.y; }}><ParrillaUep g={g} alMarcar={traerParrilla} /></View> : null}
          {g.codigo || g.soy_miembro ? (
            <Vidrio style={e.cabeza}>
              {g.codigo ? (
                <Pressable style={e.codigo} onPress={() => void compartir(textoInvitacion(g.nombre, g.codigo!)).then(setCopiado)} accessibilityRole="button" accessibilityLabel={`${t.grupos.compartirCodigo} ${g.codigo}`} testID="grupo-codigo">
                  <Text style={e.codigoTexto}>{g.codigo}</Text>
                  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none"><Path d="M9 9h10v11H9zM5 15V4h10" stroke={color.tinta2} strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" /></Svg>
                </Pressable>
              ) : null}
              {eligeAqui && g.uep_dificultad === "dificil" ? <View><PastillasUep eleccion="general" dificultad="dificil" /></View> : null}
              {copiado ? <Text style={e.sub}>{t.grupos.copiado}</Text> : null}
              <View style={{ flex: 1 }} />
              <PildoraPozo d={pozo.data} v={vPozo} alAbrir={abrirPozo} />
              {g.soy_miembro ? (
                <Pressable onPress={() => favorito.mutate({ grupo: g.id, favorito: !g.favorito })} hitSlop={8} accessibilityRole="button" accessibilityState={{ selected: g.favorito }} accessibilityLabel={t.grupos.favorito}>
                  <Marca texto={g.favorito ? `★ ${t.grupos.favorito}` : `☆ ${t.grupos.favorito}`} tono={g.favorito ? "toca" : undefined} />
                </Pressable>
              ) : null}
            </Vidrio>
          ) : null}

          {uep && !eligeAqui && (g.uep_eleccion === "propia" || g.uep_dificultad === "dificil" || g.temporada || (g.uep_vidas ?? 5) !== 5) ? (
            <View style={e.contexto}>
              {g.temporada ? <View style={estiloCrearUep.pild}><Text style={estiloCrearUep.pildTexto}>{nombreEdicion(g.temporada)}</Text></View> : null}
              <PastillasUep eleccion={g.uep_eleccion} dificultad={g.uep_dificultad} vidas={g.uep_vidas} />
            </View>
          ) : null}
          {uep && g.en_espera ? <EsperaGrupo g={g} /> : null}

          {!g.soy_miembro ? <Boton texto={t.grupos.entrarAlGrupo} alPulsar={() => unirse.mutate({ grupo: g.id })} ocupado={unirse.isPending} testID="grupo-entrar" /> : null}
          {g.soy_miembro && !g.en_espera && !eligeAqui ? (
            <Boton papel="claro" texto={uep ? t.grupos.irAElegir : t.grupos.irALlenar} testID="grupo-jugar"
              alPulsar={() => router.navigate(uep ? `/uep/${g.liga_clave}` : `/liga/${g.liga_clave}`)} />
          ) : null}

          {/* En espera no hay tabla ni jornada todavía: solo quién ya entró. */}
          {uep && g.en_espera ? null : <Segmento<Pestana> opciones={[["tabla", t.liga.tabla], ["jornada", t.grupos.jornada], ["miembros", t.grupos.miembrosTitulo]]} valor={pestana} alCambiar={setElegida} />}

          {pestana === "miembros" || (uep && g.en_espera) ? <Miembros g={g} alSalir={volver} />
            : uep ? (
              pestana === "tabla"
                ? <EnPie filas={enPie.data?.filas} cargando={enPie.isPending} deporte={g.deporte} base={enPie.data?.vidas_total ?? g.uep_vidas ?? 5} />
                : <><BarraJornadas jornadas={menuUep.jornadas} marcas={menuUep.marcas} activa={g.en_curso} valor={jornadaId} alCambiar={setJornadaElegida} />
                  {enPieJornada.data?.oculta ? <Text style={e.vacio} testID="grupo-oculta">{t.gruposUep.oculta}</Text> : null}
                  <EnPie filas={enPieJornada.data?.filas} cargando={enPieJornada.isPending} deporte={g.deporte} base={enPieJornada.data?.vidas_total ?? g.uep_vidas ?? 5} /></>
            ) : pestana === "tabla" ? <TablaTemporada tabla={tabla.data} cargando={tabla.isPending} />
            : <><BarraJornadas jornadas={g.jornadas} marcas={misPuntos.marcas} activa={g.en_curso} valor={jornadaId} alCambiar={setJornadaElegida} /><TablaJornada jornada={jornada.data} tabla={tabla.data} jornadaId={jornadaId} cargando={jornada.isPending}
                pozo={{ franja: <FranjaPozo d={pozo.data} v={vPozo} humanos={humanos} admin={g.miembros.find((m) => m.es_admin)?.usuario ?? null} soyAdmin={g.soy_admin} alAbrir={abrirPozo} />, celda: vPozo ? (u) => celdaPozo(pozo.data, vPozo, u) : null, nota: notaPozo(pozo.data, vPozo) }} /></>}
        </View>
      </ScrollView>
      <HojaPozo visible={hojaPozo} alCerrar={() => setHojaPozo(false)} grupo={g.id} jornadaId={jornadaId} jornadaNombre={g.jornadas.find((j) => j.id === jornadaId)?.nombre ?? ""} humanos={humanos} d={pozo.data} v={vPozo} />
    </View>
    </ConSello>
    </Ambito>
  );
}

/** El grupo que espera el calendario de su temporada (057): la cuenta regresiva y las vidas con que se arranca (060). */
function EsperaGrupo({ g }: { g: Grupo }) {
  const ahora = useAhora();
  const cuenta = textoCuenta(g.temporada?.inicia ?? null, ahora);
  return (
    <Vidrio style={e.espera}>
      <View style={[estiloCrearUep.pild, { alignSelf: "center", backgroundColor: color.ambarVelo }]}><Text style={[estiloCrearUep.pildTexto, { color: color.ambarTinta }]}>{t.gruposUep.enEspera}</Text></View>
      <Text style={e.esperaGrande}>{cuenta.cifra}<Text style={e.esperaChica}> {cuenta.rotulo}</Text></Text>
      {g.temporada ? <Text style={e.sub}>{t.gruposUep.arrancaCon} {nombreEdicion(g.temporada)}</Text> : null}
      <Corazones vidas={g.uep_vidas ?? 5} base={g.uep_vidas ?? 5} tamano={20} />
    </Vidrio>
  );
}

const e = StyleSheet.create({
  parrilla: { gap: 10 },
  contexto: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 4 },
  espera: { borderRadius: radio.tarjeta, padding: 16, gap: 8, alignItems: "center" },
  esperaGrande: { fontFamily: fuente.titulo, fontSize: 46, lineHeight: 50, letterSpacing: -1.6, color: color.tinta, fontVariant: ["tabular-nums"] },
  esperaChica: { fontSize: 16, letterSpacing: 0 },
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  cabeza: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radio.tarjeta },
  sub: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2 },
  codigo: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, height: 28, borderRadius: radio.pildora, backgroundColor: color.velo },
  codigoTexto: { fontFamily: fuente.titulo, fontSize: 13, letterSpacing: 1.5, color: color.tinta },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center" },
  sinGrupo: { paddingHorizontal: 30, gap: 14 },
});
