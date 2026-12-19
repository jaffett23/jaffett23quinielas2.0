/**
 * JAFFETT23 · Simulador de la Champions League (paso 5, 18 de diciembre de 2026)
 * ---------------------------------------------------------------------------
 * Las piezas elegidas en el artefacto 68 (fila A «Mitades con centro», playoff A «Parejas con
 * ⇄») y la llave en árbol vertical del artefacto 76 C. Se llena con tu quiniela: lo que dijiste
 * en la quiniela manda sobre el favorito; lo que tocas aquí manda sobre los dos. Nada se guarda
 * en la base ni puntúa; `?e=` abre un escenario compartido (el mismo de jaffett23.com).
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  codificarFutbol, escenarioFutbolVacio, leerFutbol, resolverChampions, tocarFutbol, tocarSerie, tocarSorteo, type EscenarioFutbol,
} from "@jaffett23/reglas";
import { abrirHistoria, compartirSimulador, enlaceChampions } from "@/simulador/compartir";
import { useQuinielaFutbol, useSimuladorFutbol, type SimuladorFutbol } from "@/simulador/datosFutbol";
import { FilaFutbol, LlaveChampions, PlayoffChampions, TablaChampions, type EquiposFutbol } from "@/simulador/PiezasFutbol";
import { color, fuente, radio } from "@/tema";
import { idioma, t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";
import { Vidrio } from "@/ui/Vidrio";

export default function SimuladorChampions() {
  const { e: enlace } = useLocalSearchParams<{ e?: string }>();
  const sim = useSimuladorFutbol("champions");
  const margen = useSafeAreaInsets();
  if (sim.isPending) return <View style={e.pantalla}><Luces /><ActivityIndicator color={color.magenta} style={{ marginTop: margen.top + 80 }} /></View>;
  if (!sim.data) return <View style={e.pantalla}><Luces /><Text style={[e.vacio, { marginTop: margen.top + 80 }]}>{sim.isError ? t.aviso.sinConexion : t.simuladorUcl.sinDatos}</Text></View>;
  return <Tablero key={sim.data.actualizado_en} datos={sim.data} enlace={typeof enlace === "string" ? enlace : null} />;
}

function Tablero({ datos, enlace }: { datos: SimuladorFutbol; enlace: string | null }) {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const sim = datos.simulacion;
  const equipos = useMemo<EquiposFutbol>(() => Object.fromEntries(datos.equipos.map((x) => [x.id, x])), [datos.equipos]);
  const ids = useMemo(() => datos.equipos.map((x) => x.id), [datos.equipos]);
  const [esc, setEsc] = useState<EscenarioFutbol>(() => leerFutbol(enlace, sim.pendientes));
  // Un enlace ajeno manda sobre tu quiniela: se ve el escenario de quien lo compartió.
  const quiniela = useQuinielaFutbol("champions", sim.pendientes, !enlace);
  const r = useMemo(() => resolverChampions(ids, sim, esc, enlace ? {} : quiniela), [ids, sim, esc, quiniela, enlace]);
  const jornadas = useMemo(() => [...new Set(sim.pendientes.map((p) => p.jornada))].sort((a, b) => a - b), [sim.pendientes]);
  const [jornada, setJornada] = useState<number | null>(jornadas[0] ?? null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const lugar = (id: string) => r.orden.indexOf(id) + 1;
  const tocados = Object.keys(esc.partidos).length + Object.keys(esc.llave).length + esc.sorteo.filter(Boolean).length;
  const vueltas = sim.vueltas.toLocaleString(idioma === "en" ? "en-US" : "es-MX");
  const cambiar = (f: (x: EscenarioFutbol) => EscenarioFutbol) => { setAviso(null); setEsc(f); };

  const compartir = async () => {
    setCompartiendo(false);
    const url = enlaceChampions(codificarFutbol(sim.pendientes, esc));
    const salida = await compartirSimulador(url, t.simuladorUcl.mensaje).catch(() => "nada" as const);
    setAviso(salida === "copiado" ? url : null);
  };
  // La historia de Instagram (D oscuro, como la de la NFL): la dibuja el sitio y se abre en la hoja
  // de Safari con su «Compartir imagen» mientras llega expo-sharing con la próxima compilación.
  const historia = async () => {
    setCompartiendo(false);
    await abrirHistoria(codificarFutbol(sim.pendientes, esc), "champions").catch(() => {});
  };

  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + 120 }]} showsVerticalScrollIndicator={false}>
        <View style={e.columna}>
          <View style={e.cabeza}>
            <View style={{ flex: 1 }}>
              <Text style={e.titulo} accessibilityRole="header">{t.simulador.titulo}</Text>
              <Text style={e.subtitulo}>{t.simuladorUcl.subtitulo(datos.temporada)}</Text>
            </View>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate("/liga/champions"))} hitSlop={12} style={e.equis} accessibilityRole="button" accessibilityLabel={t.simulador.cerrar}>
              <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
            </Pressable>
          </View>

          {jornadas.length ? (
            <>
              <View style={e.rotulo}><Text style={e.rotuloFuerte}>{t.simulador.partidos}</Text><Text style={e.rotuloTexto}>{t.simulador.elegidos(Object.keys(esc.partidos).length)}</Text></View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.chips}>
                {jornadas.map((j) => {
                  const tuyos = sim.pendientes.filter((p) => p.jornada === j && esc.partidos[p.partido]).length;
                  const activa = j === jornada;
                  return (
                    <Pressable key={j} onPress={() => setJornada(j)} style={[e.chip, activa && e.chipActivo]} accessibilityRole="tab" accessibilityState={{ selected: activa }}>
                      <Text style={[e.chipTexto, activa && e.chipTextoActivo]}>{t.simuladorUcl.jornada(j)}</Text>
                      {tuyos ? <Text style={[e.chipSub, activa && e.chipTextoActivo]}>{t.simulador.tuyos(tuyos)}</Text> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View>
                {sim.pendientes.map((p) => p.jornada === jornada ? (
                  <FilaFutbol key={p.partido} p={p} d={r.decisiones[p.partido]!} equipos={equipos} elegido={esc.partidos[p.partido] != null}
                    quiniela={enlace ? undefined : quiniela[p.partido]} alElegir={(res) => cambiar((x) => tocarFutbol(x, p.partido, res))} />
                ) : null)}
              </View>
            </>
          ) : null}

          <View style={e.rotulo}><Text style={e.rotuloFuerte}>{t.simuladorUcl.tabla}</Text></View>
          <Vidrio style={e.caja}><TablaChampions tabla={r.tabla} equipos={equipos} /></Vidrio>

          <View style={e.rotulo}><Text style={e.rotuloFuerte}>{t.simuladorUcl.playoff}</Text></View>
          <PlayoffChampions series={r.series} equipos={equipos} lugar={lugar} sorteo={esc.sorteo} sorteoFijo={r.sorteoFijo}
            alSortear={(b) => cambiar((x) => tocarSorteo(x, b))} alTocar={(clave, l) => cambiar((x) => tocarSerie(x, clave, l))} />

          <Vidrio style={[e.caja, { marginTop: 6, paddingHorizontal: 6 }]}>
            <LlaveChampions series={r.series} campeon={r.campeon} equipos={equipos} lugar={lugar} alTocar={(clave, l) => cambiar((x) => tocarSerie(x, clave, l))} />
          </Vidrio>
          <Text style={e.nota}>{t.simuladorUcl.nota(vueltas)}</Text>
        </View>
      </ScrollView>

      <View style={[e.pie, { paddingBottom: margen.bottom + 92 }]} pointerEvents="box-none">
        <Vidrio style={e.pieCaja}>
          {aviso ? <Text style={e.aviso} numberOfLines={1} selectable>{aviso}</Text> : null}
          {compartiendo ? (
            <>
              <Boton texto={t.simulador.historia} alPulsar={() => void historia()} />
              <View style={e.pieFila}>
                <View style={{ flex: 1 }}><Boton texto={t.simulador.laLlave} papel="oscuro" alPulsar={() => void compartir()} /></View>
                <Pressable onPress={() => setCompartiendo(false)} hitSlop={10} style={e.equisPie} accessibilityRole="button" accessibilityLabel={t.simulador.cerrar}>
                  <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M1 1l8 8M9 1L1 9" stroke={color.tinta2} strokeWidth={2} strokeLinecap="round" /></Svg>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={e.pieFila}>
              <View style={{ flex: 1 }}><Boton texto={t.simulador.limpiar} papel="claro" deshabilitado={tocados === 0} alPulsar={() => cambiar(() => escenarioFutbolVacio())} /></View>
              <View style={{ flex: 1 }}><Boton texto={t.simulador.compartir} alPulsar={() => setCompartiendo(true)} /></View>
            </View>
          )}
        </Vidrio>
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", paddingHorizontal: 30 },
  cabeza: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 2 },
  titulo: { fontFamily: fuente.titulo, fontSize: 26, color: color.tinta, letterSpacing: -0.5 },
  subtitulo: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2, marginTop: 2 },
  equis: { width: 30, height: 30, borderRadius: 15, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  caja: { borderRadius: radio.tarjeta, padding: 10 },
  rotulo: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 10, marginHorizontal: 4 },
  rotuloFuerte: { fontFamily: fuente.textoNegro, fontSize: 14, color: color.tinta },
  rotuloTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  chips: { gap: 6, paddingVertical: 2 },
  chip: { minHeight: 40, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: color.velo, justifyContent: "center" },
  chipActivo: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.tinta2 },
  chipSub: { fontFamily: fuente.textoMedio, fontSize: 11, color: color.tinta2 },
  chipTextoActivo: { color: "#fff" },
  nota: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta3, marginTop: 8, marginHorizontal: 4 },
  pie: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14, alignItems: "center" },
  pieCaja: { width: "100%", maxWidth: 520, borderRadius: 22, padding: 8, gap: 6, backgroundColor: "rgba(255,255,255,0.9)" },
  pieFila: { flexDirection: "row", alignItems: "center", gap: 8 },
  equisPie: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.velo, alignItems: "center", justifyContent: "center" },
  aviso: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, textAlign: "center", paddingHorizontal: 6 },
});
