/**
 * JAFFETT23 · Dentro de una liga · jornada en rejilla, ficha flotante y tabla con podio
 * ---------------------------------------------------------------------------
 * Arriba, el recuadro de la liga y la barra de jornadas. «Partidos» enseña la
 * jornada de dos en dos, por día; tocar un partido abre su ficha. «Tabla»
 * enseña la clasificación del país o de los amigos.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BarraJornadas } from "@/liga/BarraJornadas";
import { CabeceraLiga } from "@/liga/CabeceraLiga";
import { CeldaPartido, puntosDe } from "@/liga/CeldaPartido";
import { abierto, type Ambito, type Orden, type Partido, useGuardar, useJornada, useLiga, useLigaEquipos, useMisPuntos, useTabla } from "@/liga/datos";
import { LigaEquipos } from "@/liga/LigaEquipos";
import { llaveDia, textoDia } from "@/liga/fechas";
import { FichaPartido } from "@/liga/FichaPartido";
import { Fila, Tabla } from "@/liga/Tabla";
import { Ambito as Donde } from "@/persona/Persona";
import { ConSello } from "@/campeones/datos";
import { EntradaSalon } from "@/campeones/Salon";
import { EntradaChampions, EntradaSimulador } from "@/simulador/Entradas";
import { color, fuente } from "@/tema";
import { t } from "@/textos";
import { Luces } from "@/ui/Luces";
import { horasPorConfirmar } from "@jaffett23/reglas";
import { useAhora } from "@/ui/reloj";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import { useJalar } from "@/ui/recarga";

type Pestana = "partidos" | "tabla" | "equipos";

/** Cada liga arranca limpia: sin la llave, la pestaña y la jornada de una liga se quedaban al abrir otra. */
export default function Liga() {
  const { clave } = useLocalSearchParams<{ clave: string }>();
  return <Donde liga={clave}><ConSello liga={clave}><Pantalla key={clave} clave={clave} /></ConSello></Donde>;
}

function Pantalla({ clave }: { clave: string }) {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const ahora = useAhora();
  const [pestana, setPestana] = useState<Pestana>("partidos");
  const [elegida, setElegida] = useState<number | null>(null);
  const [fichaId, setFichaId] = useState<number | null>(null);
  const [ambito, setAmbito] = useState<Ambito>("pais");
  const [orden, setOrden] = useState<Orden>("temporada");
  const [aviso, setAviso] = useState<string | null>(null);

  const liga = useLiga(clave);
  const jornadaId = elegida ?? liga.data?.en_curso ?? null;
  const jornada = useJornada(jornadaId);
  const misPuntos = useMisPuntos(liga.data?.jornadas, liga.data?.en_curso);
  const tabla = useTabla(clave, jornadaId, ambito, orden, pestana === "tabla");
  const equipos = useLigaEquipos(clave, pestana === "equipos");
  const guardado = useGuardar(jornadaId);

  const partidos = useMemo(() => jornada.data ?? [], [jornada.data]);
  // La hora provisional del proveedor, a la vista (pedido el 2 de diciembre).
  const porConfirmar = useMemo(() => horasPorConfirmar(partidos, ahora), [partidos, ahora]);
  const cuentan = partidos.filter((p) => p.estatus !== "cancelado");
  const llenos = cuentan.filter((p) => p.mi_local != null).length;
  const siguiente = partidos.find((p) => abierto(p, ahora) && p.mi_local == null);
  const puntos = partidos.reduce((s, p) => s + (p.estatus === "final" ? puntosDe(p) ?? 0 : 0), 0);
  const dias = useMemo(() => {
    const grupos: { llave: string; rotulo: string; partidos: Partido[] }[] = [];
    for (const p of partidos) {
      const llave = llaveDia(p.inicia_en);
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.llave === llave) ultimo.partidos.push(p); else grupos.push({ llave, rotulo: textoDia(p.inicia_en), partidos: [p] });
    }
    return grupos;
  }, [partidos]);

  const guardar = (v: { partido: number; local: number; visitante: number }) => {
    setAviso(null);
    guardado.mutate(v, { onError: (err) => setAviso(/cerrado/.test(String((err as { message?: string }).message)) ? t.liga.yaCerro : t.aviso.algoFallo) });
  };
  const recargar = () => Promise.all([liga.refetch(), jornada.refetch(), misPuntos.refetch(), pestana === "tabla" ? tabla.refetch() : null, pestana === "equipos" ? equipos.refetch() : null]);
  const enFicha = partidos.find((p) => p.partido_id === fichaId) ?? null;
  const actual = liga.data?.jornadas.find((j) => j.id === jornadaId);
  const jornadaCorta = actual ? (actual.nombre.match(/^(\S)\S*\s+(\d+)$/)?.slice(1).join("") ?? actual.nombre.slice(0, 3)) : "J";
  const miFila = tabla.data?.find((f) => f.soy_yo);
  const fijarMiFila = pestana === "tabla" && miFila != null && (tabla.data?.length ?? 0) >= 3 && miFila.puesto > 3 && (tabla.data?.length ?? 0) > 9;

  const jalar = useJalar(() => recargar());
  if (liga.isPending) return <View style={e.pantalla}><Luces /><ActivityIndicator color={color.magenta} style={{ marginTop: margen.top + 80 }} /></View>;
  if (!liga.data) return <View style={e.pantalla}><Luces /><Text style={[e.vacio, { marginTop: margen.top + 80 }]}>{t.aviso.sinConexion}</Text></View>;

  return (
    <KeyboardAvoidingView style={e.pantalla} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 12, paddingBottom: margen.bottom + (fijarMiFila ? 170 : 110) }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={e.columna}>
          <CabeceraLiga nombre={liga.data.nombre} llenos={llenos} total={cuentan.length} cierraEn={siguiente?.inicia_en ?? null}
            puntos={puntos} puesto={liga.data.puesto} alCerrar={() => router.navigate("/")} />
          <BarraJornadas jornadas={liga.data.jornadas} valor={jornadaId} alCambiar={setElegida} activa={liga.data.en_curso} marcas={misPuntos.marcas} />
          <Segmento<Pestana> opciones={[["partidos", t.liga.partidos], ["tabla", t.liga.tabla], ["equipos", t.liga.pestanaLiga]]} valor={pestana} alCambiar={setPestana} />
          {aviso ? <Text style={e.aviso} accessibilityLiveRegion="polite">{aviso}</Text> : null}

          {pestana === "partidos" ? (
            jornada.isPending ? <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />
            : partidos.length === 0 ? <Text style={e.vacio}>{t.home.sinJornada}</Text>
            : dias.map((d) => (
              <View key={d.llave} style={e.dia}>
                <Text style={e.rotuloDia}>{d.rotulo}</Text>
                {parejas(d.partidos).map((par) => (
                  <View key={par[0].partido_id} style={e.par}>
                    {par.map((p) => <CeldaPartido key={p.partido_id} partido={p} deporte={liga.data!.deporte} max={liga.data!.marcador_max} porConfirmar={porConfirmar.has(p.partido_id)} guardar={guardar} alAbrir={() => setFichaId(p.partido_id)} />)}
                    {par.length === 1 ? <View style={{ flex: 1 }} /> : null}
                  </View>
                ))}
              </View>
            ))
          ) : pestana === "equipos" ? (
            <>
            {clave === "nfl" ? <EntradaSimulador /> : clave === "champions" ? <EntradaChampions /> : clave === "liga-mx" ? <EntradaChampions liga="liga-mx" /> : null}
            <LigaEquipos datos={equipos.data} cargando={equipos.isPending} deporte={liga.data.deporte} />
            </>
          ) : (
            <>
            <EntradaSalon liga={clave} nombreLiga={liga.data.nombre} />
            <Tabla filas={tabla.data} cargando={tabla.isPending} ambito={ambito} alAmbito={setAmbito} orden={orden} alOrden={setOrden} jornadaCorta={jornadaCorta} />
            </>
          )}
        </View>
      </ScrollView>

      {fijarMiFila && miFila ? (
        <View style={[e.pegada, { bottom: margen.bottom + 92 }]} pointerEvents="none">
          <Vidrio style={e.pegadaCaja}><Fila f={miFila} orden={orden} /></Vidrio>
        </View>
      ) : null}

      <FichaPartido partido={enFicha} deporte={liga.data.deporte} max={liga.data.marcador_max} guardar={guardar} alCerrar={() => setFichaId(null)} />
    </KeyboardAvoidingView>
  );
}

function parejas(lista: Partido[]): [Partido, ...Partido[]][] {
  const filas: [Partido, ...Partido[]][] = [];
  for (let i = 0; i < lista.length; i += 2) filas.push(lista.slice(i, i + 2) as [Partido, ...Partido[]]);
  return filas;
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 10 },
  dia: { gap: 8 },
  par: { flexDirection: "row", gap: 8 },
  rotuloDia: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, paddingHorizontal: 4, paddingTop: 2 },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 30 },
  aviso: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, textAlign: "center" },
  pegada: { position: "absolute", left: 0, right: 0, paddingHorizontal: 14, alignItems: "center" },
  pegadaCaja: { width: "100%", maxWidth: 520, padding: 4, borderRadius: 16 },
});
