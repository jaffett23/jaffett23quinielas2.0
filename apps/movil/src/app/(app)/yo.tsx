/**
 * JAFFETT23 · Yo · variante B con el personaje de la A
 * ---------------------------------------------------------------------------
 * Arriba, tu Blobatar en tamaño intermedio con tu usuario y tu saldo de
 * Chispas. Debajo, tres pestañas: el resumen de tu temporada (los cuatro números,
 * tus ligas y tus Chispas) y los ajustes (mis ligas, avisos, idioma, zona y la
 * cuenta) y, en medio, la tienda: cada accesorio puesto sobre tu Blobatar.
 * Coin (Etapa 6): la píldora dorada junto a las Chispas abre el monedero, y la tienda
 * lleva arriba la vitrina de Coin. Todo escondido mientras `funciones_activas.coin` esté apagado.
 */
import { dueloDe } from "@jaffett23/reglas";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { textoDia } from "@/liga/fechas";
import { useSesion } from "@/sesion/Sesion";
import { Amigos } from "@/amigos/Amigos";
import { usePendientesSociales } from "@/amigos/datos";
import { EstadoPermiso } from "@/avisos/Avisos";
import { VersionApp } from "@/ui/VersionApp";
import { Chispa } from "@/ui/Chispa";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { BlobatarGrande } from "@/ui/BlobatarGrande";
import { Boton } from "@/ui/Boton";
import { Luces } from "@/ui/Luces";
import { Segmento } from "@/ui/Segmento";
import { Vidrio } from "@/ui/Vidrio";
import { AvisoBorrado, AvisoSuspension, Cuenta } from "@/yo/Cuenta";
import { Tienda } from "@/yo/Tienda";
import { Vitrina } from "@/campeones/Vitrina";
import { AVISOS, AVISOS_CON_PANTALLA, type Yo as DatosYo, useCambiarAjustes, usePonerLiga, useYo, zonaDelAparato } from "@/yo/datos";
import { fueraDisponible } from "@/fuera/base";
import { useJalar } from "@/ui/recarga";
import { useFuncion } from "@/ui/funciones";
import { useMonedero } from "@/coin/datos";
import { HojaMonedero, SaldoCoin } from "@/coin/Monedero";


function Losa({ rotulo, cifra, nota, testID }: { rotulo: string; cifra: string; nota?: string; testID?: string }) {
  return (
    <Vidrio style={e.losa}>
      <View testID={testID} style={{ gap: 2 }}>
        <Text style={e.losaCifra} numberOfLines={1} adjustsFontSizeToFit>{cifra}</Text>
        <Text style={e.losaRotulo}>{rotulo}</Text>
        {nota ? <Text style={e.tenue} numberOfLines={1}>{nota}</Text> : null}
      </View>
    </Vidrio>
  );
}

function Resumen({ y, alVerRetos }: { y: DatosYo; alVerRetos: () => void }) {
  const mias = y.ligas.filter((l) => l.juego);
  const puntos = mias.reduce((s, l) => s + (l.puntos ?? 0), 0), exactos = mias.reduce((s, l) => s + (l.exactos ?? 0), 0);
  const mejor = mias.filter((l) => l.puesto != null).sort((a, b) => a.puesto! - b.puesto!)[0];
  const d = dueloDe(y.duelo);
  const motivo = (m: DatosYo["movimientos"][number]) => m.reto ? t.pronos.reto[m.reto as keyof typeof t.pronos.reto]?.titulo ?? t.yo.motivo.reto
    : t.yo.motivo[m.motivo as keyof typeof t.yo.motivo] ?? t.yo.motivo.otro;
  return (
    <View style={e.grupo} testID="yo-resumen">
      <Vitrina usuario={y.usuario} />
      <View style={e.losas}>
        <Losa rotulo={t.yo.puntos} cifra={String(puntos)} testID="yo-puntos" />
        <Losa rotulo={t.yo.mejorPuesto} cifra={mejor ? `${mejor.puesto}.º` : "—"} nota={mejor ? `${t.yo.en} ${mejor.nombre} · ${t.yo.de} ${mejor.jugadores}` : t.yo.sinPuesto} />
        <Losa rotulo={t.yo.exactos} cifra={String(exactos)} />
        <Losa rotulo={t.yo.duelo} cifra={`${d.ganadas}–${d.perdidas}`} nota={y.duelo.length ? `${d.empatadas} ${t.pronos.empatadas}` : t.yo.sinPuntos} />
      </View>
      <Text style={e.rotulo}>{t.yo.porLiga}</Text>
      <Vidrio style={e.lista}>
        {mias.map((l, i) => (
          <View key={l.clave} style={[e.fila, i > 0 && e.linea]}>
            <Text style={e.filaNombre} numberOfLines={1}>{l.nombre}</Text>
            <Text style={e.tenue}>{l.puesto != null ? `${l.puesto}.º ${t.yo.de} ${l.jugadores}` : t.yo.sinPuntos}</Text>
            <Text style={e.filaCifra}>{l.puntos ?? 0} <Text style={e.tenue}>{t.yo.pts}</Text></Text>
          </View>
        ))}
      </Vidrio>
      <Text style={e.rotulo}>{t.yo.movimientos}</Text>
      {y.movimientos.length ? (
        <Vidrio style={e.lista}>
          {y.movimientos.map((m, i) => (
            <View key={i} style={[e.fila, i > 0 && e.linea]} testID="yo-movimiento">
              <Text style={e.filaNombre} numberOfLines={1}>{motivo(m)}</Text>
              <Text style={e.tenue}>{textoDia(m.fecha)}</Text>
              <Text style={[e.filaCifra, { color: m.monto > 0 ? "#0E6B39" : color.tinta }]}>{m.monto > 0 ? "+" : ""}{m.monto}</Text>
            </View>
          ))}
        </Vidrio>
      ) : (
        <Vidrio style={e.vacio}>
          <Text style={e.tenue}>{t.yo.sinMovimientos}</Text>
          <Pressable onPress={alVerRetos} accessibilityRole="button" style={e.enlace} testID="yo-ver-retos"><Text style={e.enlaceTexto}>{t.yo.verRetos}</Text></Pressable>
        </Vidrio>
      )}
    </View>
  );
}

function Interruptor({ titulo, nota, valor, alCambiar, testID }: { titulo: string; nota?: string; valor: boolean; alCambiar: (v: boolean) => void; testID: string }) {
  return (
    <View style={e.ajuste}>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text style={e.filaNombre}>{titulo}</Text>
        {nota ? <Text style={e.tenue}>{nota}</Text> : null}
      </View>
      <Switch value={valor} onValueChange={alCambiar} trackColor={{ true: color.tinta, false: "#CFCBD8" }} thumbColor="#fff" {...({ activeThumbColor: "#fff" } as object)} accessibilityLabel={titulo} testID={testID} />
    </View>
  );
}

function Ajustes({ y, alSalir }: { y: DatosYo; alSalir: () => void }) {
  const router = useRouter();
  const liga = usePonerLiga();
  const ajustes = useCambiarAjustes();
  const [aviso, setAviso] = useState<string | null>(null);
  const a = y.ajustes;
  const aparato = zonaDelAparato();
  return (
    <View style={e.grupo} testID="yo-ajustes">
      <Text style={e.rotulo}>{t.yo.misLigas}</Text>
      <Vidrio style={e.lista}>
        {y.ligas.map((l, i) => (
          <View key={l.clave} style={i > 0 && e.linea}>
            <Interruptor titulo={l.nombre} nota={l.grupos > 0 ? `${l.grupos} ${l.grupos === 1 ? t.yo.enGrupos1 : t.yo.enGrupos}` : undefined} valor={l.juego} testID={`yo-liga-${l.clave}`}
              alCambiar={(v) => { setAviso(null); liga.mutate({ liga: l.clave, juego: v }, { onError: (err) => setAviso(String((err as { message?: string }).message ?? "").includes("ultima_liga") ? t.yo.ultimaLiga : t.aviso.algoFallo) }); }} />
          </View>
        ))}
      </Vidrio>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="yo-aviso">{aviso}</Text> : <Text style={[e.tenue, e.nota]}>{t.yo.ligasNota}</Text>}

      {a ? (
        <>
          <Text style={e.rotulo}>{t.yo.avisos}</Text>
          <EstadoPermiso />
          <Vidrio style={e.lista}>
            {(fueraDisponible ? AVISOS_CON_PANTALLA : AVISOS).map((k, i) => (
              <View key={k} style={i > 0 && e.linea}>
                <Interruptor titulo={t.yo.aviso[k]} nota={t.yo.avisoNota[k]} valor={a.avisos?.[k] !== false} testID={`yo-aviso-${k}`} alCambiar={(v) => ajustes.mutate({ avisos: { [k]: v } })} />
              </View>
            ))}
          </Vidrio>
          <Text style={[e.tenue, e.nota]}>{t.yo.avisosNota}</Text>

          <Text style={e.rotulo}>{t.yo.idioma}</Text>
          <Segmento<"es" | "en"> opciones={[["es", t.yo.espanol], ["en", t.yo.ingles]]} valor={a.idioma} alCambiar={(v) => ajustes.mutate({ idioma: v })} />
          <Text style={[e.tenue, e.nota]}>{t.yo.idiomaNota}</Text>

          <Text style={e.rotulo}>{t.yo.zona}</Text>
          <Vidrio style={e.lista}>
            <View style={e.ajuste}>
              <Text style={[e.filaNombre, { flex: 1 }]} testID="yo-zona">{a.zona.replace(/_/g, " ")}</Text>
              {a.zona !== aparato ? (
                <Pressable onPress={() => ajustes.mutate({ zona: aparato })} style={e.chip} accessibilityRole="button" hitSlop={8} testID="yo-zona-aparato"><Text style={e.chipTexto}>{t.yo.usarLaDelAparato}</Text></Pressable>
              ) : null}
            </View>
          </Vidrio>
        </>
      ) : null}

      <Text style={e.rotulo}>{t.yo.cuenta}</Text>
      <Cuenta y={y} alSalir={alSalir} />

      <Text style={e.rotulo}>{t.legal.titulo}</Text>
      <View style={e.legales}>
        {(["terminos", "privacidad", "reglas"] as const).map((c) => (
          <Pressable key={c} onPress={() => router.push(`/legal/${c}`)} style={e.chip} accessibilityRole="link" testID={`yo-legal-${c}`}><Text style={e.chipTexto}>{t.legal[c]}</Text></Pressable>
        ))}
      </View>

      <Text style={e.rotulo}>{t.yo.version.titulo}</Text>
      <VersionApp admin={a?.es_admin === true} />
    </View>
  );
}

export default function Yo() {
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const { perfil, salir } = useSesion();
  const yo = useYo();
  const solicitudes = usePendientesSociales().data?.solicitudes ?? 0;
  const [pestana, setPestana] = useState<"resumen" | "amigos" | "tienda" | "ajustes">("resumen");
  // Una notificación de amigos abre Yo en «Amigos».
  const { pestana: pedida } = useLocalSearchParams<{ pestana?: string }>();
  useEffect(() => { if (pedida === "amigos") setPestana("amigos"); }, [pedida]);
  const y = yo.data;
  const usuario = y?.usuario ?? perfil?.usuario ?? "";
  const coinActiva = useFuncion("coin").activa;
  const monedero = useMonedero(coinActiva);
  const m = coinActiva && monedero.data?.activa ? monedero.data : null;
  const [verMonedero, setVerMonedero] = useState(false);
  const jalar = useJalar(async () => { await Promise.all([yo.refetch(), coinActiva ? monedero.refetch() : null]); });
  return (
    <View style={e.pantalla}>
      <Luces />
      <ScrollView
        contentContainerStyle={[e.contenido, { paddingTop: margen.top + 16, paddingBottom: margen.bottom + 110 }]}
        refreshControl={<RefreshControl {...jalar} tintColor={color.magenta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={e.columna}>
          <Vidrio style={e.cabeza}>
            <View style={e.personaje}>
              <BlobatarGrande usuario={usuario} semilla={y?.semilla} puestos={y?.equipados} tamano={104} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={e.usuario} numberOfLines={1} adjustsFontSizeToFit testID="usuario-actual">{usuario}</Text>
                <Text style={e.tenue} numberOfLines={1}>{y?.pais ?? perfil?.pais_codigo ?? ""}{y ? ` · ${t.yo.desde} ${textoDia(y.desde)}` : ""}</Text>
                <View style={e.saldos}>
                  <View style={e.saldo} accessibilityLabel={`${y?.chispas ?? 0} ${t.yo.chispas}`} testID="yo-saldo">
                    <Chispa tono={color.limaTinta} tamano={16} />
                    <Text style={e.saldoCifra}>{y?.chispas ?? 0}</Text>
                    {m ? null : <Text style={e.saldoRotulo}>{t.yo.chispas}</Text>}
                  </View>
                  {m ? <SaldoCoin saldo={m.saldo} alPulsar={() => setVerMonedero(true)} /> : null}
                </View>
              </View>
            </View>
          </Vidrio>
          <AvisoSuspension y={y} />
          {y ? <AvisoBorrado y={y} /> : null}
          <Segmento<"resumen" | "amigos" | "tienda" | "ajustes"> opciones={[["resumen", t.yo.resumen], ["amigos", solicitudes > 0 ? `${t.amigos.titulo} · ${solicitudes}` : t.amigos.titulo], ["tienda", t.yo.tienda], ["ajustes", t.yo.ajustes]]} valor={pestana} alCambiar={setPestana} />
          {yo.isPending ? <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />
            : !y ? <><Text style={e.error}>{t.aviso.sinConexion}</Text><Boton papel="claro" texto={t.acceso.salir} alPulsar={() => void salir()} testID="salir" /></>
            : pestana === "resumen" ? <Resumen y={y} alVerRetos={() => router.navigate("/pronos")} />
            : pestana === "amigos" ? <Amigos yo={y.usuario} />
            : pestana === "tienda" ? <Tienda y={y} monedero={m} />
            : <Ajustes y={y} alSalir={() => void salir()} />}
        </View>
      </ScrollView>
      {m ? <HojaMonedero visible={verMonedero} alCerrar={() => setVerMonedero(false)} m={m} /> : null}
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  contenido: { paddingHorizontal: 14, alignItems: "center" },
  columna: { width: "100%", maxWidth: 520, gap: 12 },
  cabeza: { padding: 16, borderRadius: 24 },
  personaje: { flexDirection: "row", alignItems: "center", gap: 14 },
  usuario: { fontFamily: fuente.titulo, fontSize: 24, color: color.tinta, letterSpacing: -0.5 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  saldos: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 4 },
  saldo: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 11, minHeight: 34, borderRadius: radio.pildora, backgroundColor: color.lima },
  saldoCifra: { fontFamily: fuente.titulo, fontSize: 19, color: color.limaTinta, fontVariant: ["tabular-nums"] },
  saldoRotulo: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.limaTinta },
  grupo: { gap: 10 },
  losas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  losa: { flexBasis: "47%", flexGrow: 1, padding: 14, borderRadius: 20 },
  losaCifra: { fontFamily: fuente.titulo, fontSize: 30, color: color.tinta, letterSpacing: -0.8, fontVariant: ["tabular-nums"] },
  losaRotulo: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  rotulo: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta, paddingHorizontal: 6, marginTop: 4 },
  lista: { borderRadius: 20, paddingHorizontal: 4 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 10 },
  filaNombre: { flex: 1, fontFamily: fuente.textoNegro, fontSize: 13.5, color: color.tinta },
  filaCifra: { minWidth: 54, textAlign: "right", fontFamily: fuente.titulo, fontSize: 16, color: color.tinta, fontVariant: ["tabular-nums"] },
  vacio: { padding: 14, borderRadius: 20, gap: 6, alignItems: "flex-start" },
  enlace: { minHeight: 36, justifyContent: "center" },
  enlaceTexto: { fontFamily: fuente.textoNegro, fontSize: 13, color: color.magentaTinta },
  ajuste: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingVertical: 8, paddingHorizontal: 10 },
  nota: { paddingHorizontal: 6 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, paddingHorizontal: 6 },
  legales: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 11, minHeight: 34, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.velo },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta },
});
