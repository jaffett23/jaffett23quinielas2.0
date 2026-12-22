/**
 * JAFFETT23 · Home · variante «Lo urgente primero»
 * ---------------------------------------------------------------------------
 * Arriba, el selector de juego con lo que cierra pronto en cada uno. Debajo, en
 * Quinielas, la tira de partidos que cierran en menos de 30 minutos y las ligas
 * en filas compactas; en Último en pie, tus vidas y tu elección por liga.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Campana } from "@/avisos/Avisos";
import { AgregarLiga } from "@/home/AgregarLiga";
import { AvisoAndroid } from "@/home/AvisoAndroid";
import { AvisoSuspension } from "@/yo/Cuenta";
import { useYo } from "@/yo/datos";
import { useCierranPronto, useResumenHome } from "@/home/datos";
import { FilaFantasy, FilaQuiniela, FilaUltimoEnPie } from "@/home/FilaLiga";
import { useCalendarioFantasy, useLigasFantasy, useMiFantasy, type LigaFantasy } from "@/fantasy/datos";
import { ordenarFantasy, ordenarPorCierre } from "@jaffett23/reglas";
import { type Juego, SelectorJuego } from "@/home/SelectorJuego";
import { TiraUrgente } from "@/home/TiraUrgente";
import { TarjetaRaya } from "@/simulador/Entradas";
import { useMiRitmo } from "@/ritmo/datos";
import { InicioPasos, PrimerResultado } from "@/ritmo/Pasos";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Cierre } from "@/ui/Cierre";
import { Luces } from "@/ui/Luces";
import { useFuncion } from "@/ui/funciones";
import { useAhora } from "@/ui/reloj";
import { Vidrio } from "@/ui/Vidrio";
import { useEscritorio } from "@/ui/pantalla";
import { useJalar } from "@/ui/recarga";

const MEDIA_HORA = 30 * 60_000;

export default function Home() {
  // Si la cuenta está suspendida, se avisa donde primero se mira.
  const yo = useYo();
  const { sesion } = useSesion();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const quieto = useReducedMotion();
  // En la pantalla grande la campana vive en el riel (ui/BarraLateral).
  const escritorio = useEscritorio();
  const ahora = useAhora();
  const [juego, setJuego] = useState<Juego>("quiniela");
  // Quien llega ve una cosa a la vez (ritmo/Pasos.tsx, 085); quien ya juega, Inicio de siempre.
  const ritmo = useMiRitmo();
  const pasos = ritmo.data?.activo && ritmo.data.marcadores > 0 ? ritmo.data : null;
  // Mientras llega esa respuesta por primera vez no se enseña nada, para no poner todo y quitarlo. Con un fallo o sin red, sale todo.
  const esperando = ritmo.isPending && ritmo.fetchStatus === "fetching" && ritmo.failureCount === 0;
  // Quien entró por Último en pie o Fantasy cae en ese juego.
  const { juego: pedido } = useLocalSearchParams<{ juego?: string }>();
  useEffect(() => {
    if (pedido !== "uep" && pedido !== "fantasy") return;
    setJuego(pedido);
    router.setParams({ juego: undefined });
  }, [pedido, router]);
  const uepAbierto = useFuncion("ultimo_en_pie").activa;
  // Fantasy (055): las ligas con precios en su temporada vigente, con el interruptor encendido.
  const fantasyAbierto = useFuncion("fantasy").activa;
  const ligasFantasy = useLigasFantasy(fantasyAbierto);
  const calendario = useCalendarioFantasy((ligasFantasy.data ?? []).map((l) => l.liga_id));
  const resumen = useResumenHome();
  const pronto = useCierranPronto();

  const ligas = useMemo(() => resumen.data ?? [], [resumen.data]);
  // Primero la que cierra antes (@jaffett23/reglas). El minuto, no el segundo: el orden no cambia
  // más rápido que eso y así la lista no se recalcula con cada tic del reloj.
  const minuto = Math.floor(ahora / 60_000) * 60_000;
  const porCierre = useMemo(() => ordenarPorCierre(ligas, minuto, (l) => [l.cierra_en, l.aparte_cierra_en]), [ligas, minuto]);
  // Fantasy: primero las que juegan, luego la que empieza antes (21 dic 2026).
  const conFantasy = useMemo(() => ordenarFantasy(ligasFantasy.data ?? [], minuto, (l) => !!calendario.data?.[l.liga_id]?.vivo,
    (l) => calendario.data?.[l.liga_id]?.proximo), [ligasFantasy.data, calendario.data, minuto]);
  const conUep = useMemo(() => ordenarPorCierre(ligas.filter((l) => l.modalidades.includes("ultimo_en_pie")), minuto, (l) => [l.uep_cierra_en]), [ligas, minuto]);
  const urgentes = (pronto.data ?? []).filter((p) => new Date(p.inicia_en).getTime() > ahora);
  const uepUrgentes = conUep.filter((l) => !l.uep_equipo && (l.uep_vidas ?? 5) > 0 && l.uep_cierra_en && new Date(l.uep_cierra_en).getTime() - ahora < MEDIA_HORA).length;

  const recargar = () => Promise.all([resumen.refetch(), pronto.refetch(), ritmo.refetch()]);

  const jalar = useJalar(() => recargar());
  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={e.columna}>
          {escritorio ? null : <View style={e.arriba}><Campana /></View>}
          <AvisoSuspension y={yo.data} />
          <PrimerResultado resultado={ritmo.data?.resultado} />
          {pasos ? <InicioPasos mio={pasos} /> : null}
          <AvisoAndroid />
          {pasos || esperando ? null : <>
          <SelectorJuego
            valor={juego}
            alCambiar={setJuego}
            opciones={[
              { valor: "quiniela", rotulo: t.home.quinielas, cuenta: urgentes.length },
              { valor: "uep", rotulo: t.home.ultimoEnPie, cuenta: uepAbierto ? uepUrgentes : 0, apagada: !uepAbierto },
              { valor: "fantasy", rotulo: t.home.fantasy, apagada: !fantasyAbierto },
            ]}
          />

          <Animated.View key={juego} entering={quieto ? undefined : FadeIn.duration(260)} style={e.lista}>
            {juego === "quiniela" && (
              <>
                <TiraUrgente partidos={urgentes} />
                {porCierre.map((l) => <FilaQuiniela key={l.liga_id} liga={l} alTocar={() => router.navigate(`/liga/${l.clave}`)} />)}
                {porCierre.some((l) => l.clave === "nfl") ? <TarjetaRaya ahora={ahora} /> : null}
              </>
            )}
            {juego === "uep" && !uepAbierto && (
              <Vidrio style={e.fantasy}>
                <View style={e.prontoTexto}>
                  <Text style={e.fantasyTitulo}>{t.home.ultimoEnPie}</Text>
                  <Text style={e.prontoNota}>{t.home.uepPronto}</Text>
                </View>
                <Cierre texto={t.home.pronto} />
              </Vidrio>
            )}
            {juego === "uep" && uepAbierto && conUep.map((l) => <FilaUltimoEnPie key={l.liga_id} liga={l} alTocar={() => router.navigate(`/uep/${l.clave}`)} />)}
            {juego === "fantasy" && fantasyAbierto && conFantasy.map((l) => <FantasyDeLiga key={l.clave} l={l} vivo={!!calendario.data?.[l.liga_id]?.vivo} proximo={calendario.data?.[l.liga_id]?.proximo ?? null} />)}
            {juego === "fantasy" && (!fantasyAbierto || (ligasFantasy.isSuccess && conFantasy.length === 0)) && (
              <Vidrio style={e.fantasy}>
                <Text style={e.fantasyTitulo}>{t.home.fantasy}</Text>
                <Cierre texto={t.home.pronto} />
              </Vidrio>
            )}
            {juego !== "fantasy" && (juego !== "uep" || uepAbierto) && !resumen.isPending && <AgregarLiga usuarioId={sesion?.user.id} juego={ligas.map((l) => l.liga_id)} />}
          </Animated.View>
          </>}
        </View>
      </ScrollView>
    </View>
  );
}

/** Una fila de Fantasy por liga: su edición, la jornada y tus puntos. */
function FantasyDeLiga({ l, vivo, proximo }: { l: LigaFantasy; vivo: boolean; proximo: string | null }) {
  const mia = useMiFantasy(l.temporada);
  const router = useRouter();
  return <FilaFantasy clave={l.clave} liga={l.liga} edicion={l.nombre} jornada={mia.data?.jornada?.nombre ?? null} puntos={mia.data?.total ?? 0}
    vivo={vivo} proximo={proximo} alTocar={() => router.navigate(`/fantasy/${l.clave}`)} />;
}

const e = StyleSheet.create({
  arriba: { flexDirection: "row", justifyContent: "flex-end", marginBottom: -6 },
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 12 },
  lista: { gap: 8 },
  fantasy: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 22, borderRadius: radio.tarjeta },
  prontoTexto: { flex: 1, gap: 2, paddingRight: 12 },
  prontoNota: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2 },
  fantasyTitulo: { fontFamily: fuente.titulo, fontSize: 21, color: color.tinta },
});
