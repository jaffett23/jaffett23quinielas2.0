/**
 * JAFFETT23 · Quien llega · lo que ve en Inicio
 * ---------------------------------------------------------------------------
 *   InicioPasos    → una cosa a la vez: la tarjeta magenta con el paso, cuántos faltan y su botón;
 *                    debajo, solo lo que ya es suyo (su liga y sus grupos), y al pie «Ver todo».
 *   PrimerResultado→ la tarjeta suelta, sin número de paso: sale cuando termina su primer partido,
 *                    vaya en el paso que vaya o con todo abierto, hasta que abre el recibo.
 */
import { jornadaLlena, type PasoRitmo, ritmo } from "@jaffett23/reglas";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useInsistirAvisos } from "@/avisos/Avisos";
import { useFavorito, useMisGrupos } from "@/grupos/datos";
import { FilaGrupo } from "@/grupos/Piezas";
import { useAgregarLiga, useResumenHome } from "@/home/datos";
import { FilaQuiniela } from "@/home/FilaLiga";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Corazon } from "@/ui/Coin";
import { Boton } from "@/ui/Boton";
import { Vidrio } from "@/ui/Vidrio";
import { contarPaso } from "./contar";
import { type MiRitmo, type Resultado, useCambiarRitmo } from "./datos";
import { Recibo } from "./Recibo";

type Activo = Extract<MiRitmo, { activo: true }>;

export function InicioPasos({ mio }: { mio: Activo }) {
  const router = useRouter();
  const quieto = useReducedMotion();
  const enInicio = usePathname() === "/";
  const { sesion } = useSesion();
  const cambiar = useCambiarRitmo();
  const insistir = useInsistirAvisos();
  const agregar = useAgregarLiga(sesion?.user.id);
  const resumen = useResumenHome();
  const grupos = useMisGrupos();
  const favorito = useFavorito();
  const r = ritmo(mio);

  // Sin pasos por hacer, se abre todo. Una sola vez: el cambio se ve al instante.
  const acabo = r.paso === null;
  const { mutate } = cambiar;
  useEffect(() => { if (acabo) mutate({ que: "todo" }); }, [acabo, mutate]);

  // Con la jornada llena y su primer partido por jugarse es cuando un aviso sirve de algo.
  const llena = enInicio && jornadaLlena(mio) && !mio.resultado;
  const { local, visitante } = mio.primero ?? {};
  useEffect(() => { if (llena && local && visitante) insistir({ local, visitante }); }, [llena, local, visitante, insistir]);

  const aLiga = () => router.navigate(`/liga/${mio.liga}`);
  const partidos = `${mio.faltan} ${mio.faltan === 1 ? t.ritmo.partido : t.ritmo.partidos}`;
  const saltar = (paso: 3 | 4) => ({ texto: t.avisos.ahoraNo, alTocar: () => cambiar.mutate({ que: "saltar" as const, paso }), testID: "paso-ahora-no" });
  const tarjeta: Record<PasoRitmo, () => Omit<PropsTarjeta, "lugar" | "total" | "faltan">> = {
    1: () => ({ titulo: t.ritmo.primerosTres, nota: partidos, boton: t.ritmo.llenar, alTocar: aLiga }),
    2: () => ({ titulo: t.ritmo.completa, nota: partidos, boton: t.ritmo.llenar, alTocar: aLiga }),
    3: () => ({
      titulo: t.ritmo.quienMas, boton: t.grupos.crearGrupo, alTocar: () => router.navigate({ pathname: "/grupos", params: { hoja: "crear" } }),
      otros: [{ texto: t.ritmo.tengoCodigo, alTocar: () => router.navigate({ pathname: "/grupos", params: { hoja: "codigo" } }), testID: "paso-codigo" }, saltar(3)],
    }),
    4: () => ({
      titulo: t.home.ultimoEnPie, nota: t.ritmo.uepNota, icono: true, boton: t.ritmo.elegirEquipo, ocupado: agregar.isPending,
      // La liga entra a Inicio para que su elección se vea ahí después.
      alTocar: () => { const u = mio.uep; if (u) agregar.mutate(u.liga_id, { onSettled: () => router.navigate(`/uep/${u.clave}`) }); },
      otros: [saltar(4)],
    }),
  };

  return (
    <View style={e.lista} testID="ritmo-inicio">
      {r.paso ? (
        <Animated.View key={r.paso} entering={quieto ? undefined : FadeInDown.duration(280)}>
          <Tarjeta {...tarjeta[r.paso]()} lugar={r.lugar} total={r.total} faltan={r.faltan} />
        </Animated.View>
      ) : null}
      {(resumen.data ?? []).map((l) => <FilaQuiniela key={l.liga_id} liga={l} alTocar={() => router.navigate(`/liga/${l.clave}`)} />)}
      {(grupos.data ?? []).map((g) => <FilaGrupo key={g.id} g={g} alAbrir={() => router.navigate(`/grupo/${g.id}`)} alFavorito={() => favorito.mutate({ grupo: g.id, favorito: !g.favorito })} />)}
      <Pressable onPress={() => { contarPaso("ver_todo"); cambiar.mutate({ que: "todo" }); }} style={e.verTodo} accessibilityRole="button" testID="ver-todo">
        <Text style={e.verTodoTexto}>{t.ritmo.verTodo}</Text>
      </Pressable>
    </View>
  );
}

type Otro = { texto: string; alTocar: () => void; testID: string };
type PropsTarjeta = {
  lugar: number; total: number; faltan: number; titulo: string; nota?: string; icono?: boolean;
  boton: string; ocupado?: boolean; alTocar: () => void; otros?: Otro[];
};

function Tarjeta({ lugar, total, faltan, titulo, nota, icono, boton, ocupado, alTocar, otros }: PropsTarjeta) {
  return (
    <View style={e.tarjeta} testID={`paso-${lugar}`}>
      <View style={e.entre}>
        <Text style={e.paso}>{t.ritmo.paso} {lugar} {t.ritmo.de} {total}</Text>
        <Text style={e.paso}>{faltan === 1 ? t.ritmo.ultimo : `${t.ritmo.faltan} ${faltan}`}</Text>
      </View>
      <View style={e.barras} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: lugar - 1 }}>
        {Array.from({ length: total }, (_, i) => <View key={i} style={[e.barra, i < lugar - 1 && e.barraHecha]} />)}
      </View>
      <View style={e.cuerpo}>
        {icono ? <View style={e.icono}><Corazon tamano={28} tinta={color.rojo} /></View> : null}
        <View style={e.textos}>
          <Text style={e.titulo} accessibilityRole="header">{titulo}</Text>
          {nota ? <Text style={e.nota}>{nota}</Text> : null}
        </View>
      </View>
      <View style={e.fondoBoton}><Boton papel="claro" texto={boton} ocupado={ocupado} alPulsar={alTocar} testID="paso-boton" /></View>
      {otros ? (
        <View style={e.otros}>
          {otros.map((o) => <Pressable key={o.testID} onPress={o.alTocar} style={e.otro} accessibilityRole="button" testID={o.testID}><Text style={e.otroTexto}>{o.texto}</Text></Pressable>)}
        </View>
      ) : null}
    </View>
  );
}

export function PrimerResultado({ resultado }: { resultado: Resultado | null | undefined }) {
  const quieto = useReducedMotion();
  const cambiar = useCambiarRitmo();
  // El recibo se queda con su copia: al abrirlo la base ya lo da por visto y la tarjeta se va.
  const [abierto, setAbierto] = useState<Resultado | null>(null);
  const abrir = (r: Resultado) => { contarPaso("recibo"); setAbierto(r); cambiar.mutate({ que: "recibo" }); };
  return (
    <>
      {resultado ? (
        <Animated.View entering={quieto ? undefined : FadeIn.duration(260)}>
          <Vidrio style={e.suelta}>
            <Text style={e.sueltaTitulo} testID="primer-resultado">{resultado.local} {resultado.goles_local}–{resultado.goles_visitante} {resultado.visitante}</Text>
            <Boton texto={t.ritmo.cuantoSume} alPulsar={() => abrir(resultado)} testID="cuanto-sume" />
          </Vidrio>
        </Animated.View>
      ) : null}
      {abierto ? <Recibo r={abierto} alCerrar={() => setAbierto(null)} /> : null}
    </>
  );
}

const e = StyleSheet.create({
  lista: { gap: 10 },
  tarjeta: { padding: 18, borderRadius: radio.tarjeta, backgroundColor: color.magentaTinta, gap: 14 },
  entre: { flexDirection: "row", justifyContent: "space-between" },
  paso: { fontFamily: fuente.textoNegro, fontSize: 13, color: "#fff", fontVariant: ["tabular-nums"] },
  barras: { flexDirection: "row", gap: 5, marginTop: -4 },
  barra: { flex: 1, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.35)" },
  barraHecha: { backgroundColor: color.lima },
  cuerpo: { flexDirection: "row", alignItems: "center", gap: 12 },
  icono: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  textos: { flex: 1, minWidth: 0, gap: 3 },
  titulo: { fontFamily: fuente.titulo, fontSize: 25, lineHeight: 30, color: "#fff", letterSpacing: -0.6 },
  nota: { fontFamily: fuente.textoMedio, fontSize: 15, lineHeight: 20, color: "#fff", fontVariant: ["tabular-nums"] },
  fondoBoton: { borderRadius: radio.boton, backgroundColor: "#fff" },
  otros: { flexDirection: "row", justifyContent: "space-around", marginVertical: -6 },
  otro: { minHeight: 44, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  otroTexto: { fontFamily: fuente.textoNegro, fontSize: 14, color: "#fff" },
  suelta: { padding: 16, borderRadius: radio.tarjeta, gap: 12 },
  sueltaTitulo: { fontFamily: fuente.titulo, fontSize: 20, lineHeight: 25, color: color.tinta, letterSpacing: -0.4 },
  verTodo: { alignSelf: "center", minHeight: 44, paddingHorizontal: 18, justifyContent: "center", marginTop: 6 },
  verTodoTexto: { fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta2 },
});
