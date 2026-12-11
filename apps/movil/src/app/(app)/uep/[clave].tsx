/**
 * JAFFETT23 · Último en pie por dentro · variante A, por partidos
 * ---------------------------------------------------------------------------
 * Arriba, la liga con tus vidas y tu situación. Debajo, tres pestañas: elegir
 * (los partidos de la jornada, cada uno con sus dos equipos tocables), quién
 * sigue en pie en tu país y tu historial.
 */
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useFuncion } from "@/ui/funciones";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Ambito } from "@/persona/Persona";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useElegir, useEnPie, useRetoUep, useUep } from "@/uep/datos";
import { EnPie, Historial } from "@/uep/EnPie";
import { PartidoUep } from "@/uep/PartidoUep";
import { Castigo, equipoPorId, Tableros } from "@/uep/Tableros";
import { type TableroGrupo, useElegirEnGrupo, useTableros } from "@/uep/datos-tableros";
import { detalleFuera, Situacion } from "@/uep/Situacion";
import { HojaCorazon, Hueco, TarjetaVolver } from "@/coin/Corazon";
import { useCorazon } from "@/coin/datos";
import { Corazones } from "@/ui/Corazones";
import { Luces } from "@/ui/Luces";
import { useAhora } from "@/ui/reloj";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import { useJalar } from "@/ui/recarga";

type Pestana = "elegir" | "pie" | "historial";

const ERRORES: Record<string, string> = {
  equipo_vetado: t.gruposUep.errVetado, grupo_en_espera: t.gruposUep.errEspera, jornada_fuera_del_grupo: t.gruposUep.errFuera,
  cerrado: t.uep.errCerrado, equipo_repetido: t.uep.errRepetido, eleccion_ya_cerrada: t.uep.errYaJuega, eliminado: t.uep.errFuera, uep_cerrado: t.home.uepPronto,
};

export default function UltimoEnPie() {
  const { clave, tablero } = useLocalSearchParams<{ clave: string; tablero?: string }>();
  // Cerrado para todos (funciones_activas, 036): un enlace o un aviso viejo no abre la pantalla.
  const { activa, cargando } = useFuncion("ultimo_en_pie");
  if (cargando) return null;
  if (!activa) return <Redirect href="/" />;
  return <Ambito liga={clave}><Pantalla key={clave} clave={clave} inicial={tablero ?? "pais"} /></Ambito>;
}

function Pantalla({ clave, inicial }: { clave: string; inicial: string }) {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const ahora = useAhora();
  const [pestana, setPestana] = useState<Pestana>("elegir");
  const [aviso, setAviso] = useState<string | null>(null);
  const uep = useUep(clave);
  const tabla = useEnPie(clave, pestana === "pie" || !uep.data?.jornada);
  const elegir = useElegir(clave);
  const d = uep.data;
  // «De visita» de la jornada que se elige (048): los «+15» de los visitantes.
  const reto = useRetoUep(clave, d?.jornada?.id);
  // El corazón extra (Coin, 051): solo con Coin encendido y una jornada en juego.
  const coinActiva = useFuncion("coin").activa;
  const corazon = useCorazon(clave, coinActiva && !!d?.jornada);
  const [hojaCorazon, setHojaCorazon] = useState(false);
  const ofrece = coinActiva && !!d?.jornada && !!corazon.data?.puede;
  // Los tableros (057): tu país y un tablero por cada grupo con elección propia de esta liga.
  const { tableros, generales, recargar: recargarTableros } = useTableros(clave);
  const elegirEnGrupo = useElegirEnGrupo(clave);
  const [activo, setActivo] = useState(inicial);
  const tg = tableros.find((x) => x.grupo.id === activo) ?? null;
  const tb = tg?.tablero ?? null;
  const enGrupo = !!tg;
  const [copiando, setCopiando] = useState<string | null>(null);

  // Con la fase regular terminada no hay nada que elegir: se abre en «En pie».
  const vista: Pestana = !d?.jornada && pestana === "elegir" ? "pie" : pestana;
  // En un tablero propio Normal, sus usados («J3»); en Difícil la base no los manda (Memoria).
  const usados = useMemo(() => enGrupo
    ? new Map((tb?.usados ?? []).map((u) => [u.equipo_id, `${t.uep.j}${u.jornada}`]))
    : new Map((d?.usados ?? []).map((u) => [u.equipo_id, u.nombre])), [enGrupo, tb?.usados, d?.usados]);
  // Lo abierto primero, después lo que se juega y al final lo terminado.
  const partidos = useMemo(() => {
    const rango = (estatus: string, inicia: string) => (estatus === "programado" && new Date(inicia).getTime() > ahora ? 0 : estatus === "en_curso" ? 1 : 2);
    return (d?.partidos ?? []).slice().sort((a, b) => rango(a.estatus, a.inicia_en) - rango(b.estatus, b.inicia_en) || a.inicia_en.localeCompare(b.inicia_en));
  }, [d?.partidos, ahora]);
  // Con tu equipo ya en juego, la jornada queda decidida: no se puede cambiar.
  const mismaJornada = !enGrupo || (!!tb && tb.jornada_id === d?.jornada?.id);
  const eleccion = enGrupo ? (mismaJornada ? tb?.elegido ?? null : null) : d?.eleccion ?? null;
  const partidoMio = eleccion ? d?.partidos.find((p) => p.partido_id === eleccion.partido_id) : undefined;
  const fijo = (enGrupo ? !tb || tb.estado !== "jugando" || !mismaJornada : !!d?.yo.fuera) || (!!partidoMio && new Date(partidoMio.inicia_en).getTime() <= ahora);
  const eligioLocal = !!partidoMio && partidoMio.local.id === eleccion?.equipo_id;
  const vetado = enGrupo && mismaJornada ? tb?.vetado ?? null : null;

  const alFallar = (err: unknown) => {
    const clave = Object.keys(ERRORES).find((k) => String((err as { message?: string }).message ?? "").includes(k));
    setAviso(clave ? ERRORES[clave]! : t.aviso.algoFallo);
  };
  const alElegir = (partido: number, equipo: number) => {
    setAviso(null);
    if (tg) elegirEnGrupo.mutate({ grupo: tg.grupo.id, partido, equipo }, { onError: alFallar });
    else elegir.mutate({ partido, equipo }, { onError: alFallar });
  };
  // «La de mi país»: tu elección general, si su partido no ha empezado y el equipo se puede ahí.
  const paisAbierto = !!d?.eleccion && !!d.partidos.find((p) => p.partido_id === d.eleccion!.partido_id && p.estatus === "programado" && new Date(p.inicia_en).getTime() > ahora);
  const copiable = (x: TableroGrupo) => paisAbierto && !!x.tablero && x.tablero.estado === "jugando" && x.tablero.jornada_id === d?.jornada?.id
    && x.tablero.vetado !== d?.eleccion?.equipo_id && !(x.tablero.usados ?? []).some((u) => u.equipo_id === d?.eleccion?.equipo_id);
  const alCopiar = (x: TableroGrupo) => {
    if (!d?.eleccion) return;
    setAviso(null); setCopiando(x.grupo.id);
    elegirEnGrupo.mutate({ grupo: x.grupo.id, partido: d.eleccion.partido_id, equipo: d.eleccion.equipo_id }, { onError: alFallar, onSettled: () => setCopiando(null) });
  };

  const jalar = useJalar(async () => { await Promise.all([uep.refetch(), reto.refetch(), recargarTableros(), vista === "pie" ? tabla.refetch() : null]); });
  if (uep.isPending) return <View style={e.pantalla}><Luces /><ActivityIndicator color={color.magenta} style={{ marginTop: margen.top + 80 }} /></View>;
  if (!d) return <View style={e.pantalla}><Luces /><Text style={[e.vacio, { marginTop: margen.top + 80 }]}>{uep.isError ? t.aviso.sinConexion : t.uep.sinUep}</Text></View>;

  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={e.columna}>
          <Vidrio style={e.cabeza}>
            <View style={e.cabezaFila}>
              <Text style={e.liga} numberOfLines={1}>{d.nombre}</Text>
              {d.jornada || d.historial.length > 0 ? (
                <View style={e.vidas}>
                  <Corazones vidas={d.yo.vidas} compradas={d.yo.compradas} tamano={18} />
                  {ofrece ? <Hueco alPulsar={() => setHojaCorazon(true)} /> : null}
                </View>
              ) : null}
            </View>
            <View style={e.cabezaFila}>
              <Text style={e.sub}>{d.jornada ? `${d.jornada.nombre} · ` : ""}{d.edicion.de > 1 ? `${t.uep.vuelta} ${d.edicion.numero} ${t.uep.de} ${d.edicion.de}` : t.home.ultimoEnPie}</Text>
              {d.yo.jugadores > 0 ? <Text style={e.sub}><Text style={e.subFuerte}>{d.yo.en_pie} {t.uep.de} {d.yo.jugadores}</Text> {t.uep.enPie}{d.yo.puesto ? ` · ${d.yo.puesto}.º` : ""}</Text> : null}
            </View>
            <Pressable onPress={() => router.navigate("/")} hitSlop={12} style={e.equis} accessibilityRole="button" accessibilityLabel={t.liga.volver} testID="uep-cerrar">
              <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
            </Pressable>
          </Vidrio>

          {d.yo.fuera && ofrece && corazon.data ? <TarjetaVolver estado={corazon.data} detalle={detalleFuera(d)} alPulsar={() => setHojaCorazon(true)} /> : <Situacion d={d} />}
          {!d.yo.oficial && d.jornada ? (
            <View style={e.espectador} testID="uep-espectador">
              <Text style={e.espectadorTitulo}>{t.uep.espectador}</Text>
              <Text style={e.espectadorTexto}>{t.uep.espectadorPorque} {d.edicion.primera}. {d.edicion.siguiente ? `${t.uep.espectadorHasta} ${d.edicion.siguiente}.` : t.uep.espectadorFin}</Text>
            </View>
          ) : null}
          {aviso ? <Text style={e.aviso} accessibilityLiveRegion="polite">{aviso}</Text> : null}

          <Segmento<Pestana> opciones={d.jornada ? [["elegir", t.uep.elegir], ["pie", t.uep.pestanaEnPie], ["historial", t.uep.historial]] : [["pie", t.uep.pestanaEnPie], ["historial", t.uep.historial]]} valor={vista} alCambiar={setPestana} />

          {vista === "elegir" ? (
            d.jornada ? (
              <>
                {tableros.length > 0 ? (
                  <Tableros partidos={d.partidos} deporte={d.deporte} generales={generales} tableros={tableros} jornadaId={d.jornada.id}
                    pais={{ vidas: d.yo.vidas, compradas: d.yo.compradas, elegido: d.eleccion, jugando: !d.yo.fuera }}
                    activo={tg ? tg.grupo.id : "pais"} alActivar={(id) => { setAviso(null); setActivo(id); }} copiable={copiable} alCopiar={alCopiar} copiando={copiando} />
                ) : null}
                {tableros.length > 0 ? <Text style={e.eligiendo} numberOfLines={1}>{t.gruposUep.eligiendoPara} {tg ? tg.grupo.nombre : t.gruposUep.tuPais}</Text> : null}
                {tb?.castigo && mismaJornada ? <Castigo repitio={equipoPorId(d.partidos, tb.castigo.repitio)} jornada={tb.castigo.jornada} vetado={equipoPorId(d.partidos, tb.castigo.vetado)} /> : null}
                {partidos.map((p) => (
                  <PartidoUep key={p.partido_id} p={p} deporte={d.deporte} elegido={eleccion?.equipo_id ?? null} usados={usados} bloqueado={fijo} alElegir={alElegir}
                    reto={!enGrupo && reto.data && reto.data.jornada.id === d.jornada?.id ? reto.data : null} eligioLocal={eligioLocal} vetado={vetado} />
                ))}
              </>
            ) : <Text style={e.vacio}>{t.uep.sinJornada}</Text>
          ) : vista === "pie" ? (
            <EnPie filas={tabla.data} cargando={tabla.isPending} deporte={d.deporte} />
          ) : (
            <Historial pasos={d.historial} deporte={d.deporte} />
          )}
        </View>
      </ScrollView>
      {corazon.data ? (
        <HojaCorazon visible={hojaCorazon} alCerrar={() => setHojaCorazon(false)} liga={clave} nombre={d.nombre} vidas={d.yo.vidas} compradas={d.yo.compradas} estado={corazon.data} />
      ) : null}
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  cabeza: { padding: 14, paddingRight: 44, borderRadius: radio.tarjeta, gap: 6 },
  cabezaFila: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" },
  vidas: { flexDirection: "row", alignItems: "center", gap: 4 },
  liga: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, letterSpacing: -0.4, flexShrink: 1 },
  sub: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, fontVariant: ["tabular-nums"] },
  subFuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
  equis: { position: "absolute", top: 9, right: 9, width: 26, height: 26, borderRadius: 13, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  espectador: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: "#E6F1FD", gap: 2 },
  espectadorTitulo: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: "#0F5FAE" },
  espectadorTexto: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2 },
  aviso: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, textAlign: "center" },
  eligiendo: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta, paddingHorizontal: 6, paddingTop: 2 },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
});
