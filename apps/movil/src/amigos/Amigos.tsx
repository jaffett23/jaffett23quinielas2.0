/**
 * Yo › Amigos (variante B, decidida el 1 de diciembre de 2026).
 * Arriba lo que espera respuesta; luego agregar por usuario exacto; luego cada
 * amigo en su tarjeta, de dos en dos (7 de diciembre de 2026), con sus puntos en la liga elegida y el cara a cara de la
 * temporada (solo las jornadas que jugaron los dos). Tocar una tarjeta abre el
 * detalle: jornada por jornada, su Último en pie y «Quitar de amigos».
 */
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { compartir } from "@/grupos/datos";
import { Hoja } from "@/grupos/Piezas";
import { useAbrirFicha } from "@/persona/Persona";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { Boton } from "@/ui/Boton";
import { Vidrio } from "@/ui/Vidrio";
import { type Amigo, buscarPersona, errorDeAmigos, type MisAmigos, type Solicitud, useCaraACara, useMisAmigos, usePedirAmistad, useQuitarAmistad, useResponderAmistad } from "./datos";

function Chip({ texto, alTocar, fuerte, ocupado, testID, etiqueta }: { texto: string; alTocar: () => void; fuerte?: boolean; ocupado?: boolean; testID?: string; etiqueta?: string }) {
  return (
    <Pressable onPress={alTocar} disabled={ocupado} style={[e.chip, fuerte && e.chipFuerte]} hitSlop={6} accessibilityRole="button" accessibilityLabel={etiqueta ?? texto} testID={testID}>
      <Text style={[e.chipTexto, fuerte && e.chipTextoFuerte]}>{texto}</Text>
    </Pressable>
  );
}

function Recibidas({ lista }: { lista: Solicitud[] }) {
  const responder = useResponderAmistad();
  const [aviso, setAviso] = useState<string | null>(null);
  if (lista.length === 0) return null;
  return (
    <View testID="amigos-recibidas"><Vidrio style={[e.caja, e.cajaAviso]}>
      <Text style={e.etiqueta}>{t.amigos.solicitudes} · {lista.length}</Text>
      {lista.map((s, i) => (
        <View key={s.usuario} style={[e.fila, i > 0 && e.linea]}>
          <Blobatar usuario={s.usuario} semilla={s.semilla} tamano={34} />
          <View style={e.medio}><Text style={e.nombre} numberOfLines={1}>{s.usuario}</Text><Text style={e.tenue} numberOfLines={1}>{t.amigos.quiereSerTuAmigo}</Text></View>
          <Chip texto={t.amigos.rechazar} etiqueta={`${t.amigos.rechazar}: ${s.usuario}`} ocupado={responder.isPending} alTocar={() => responder.mutate({ usuario: s.usuario, aceptar: false })} testID={`rechazar-${s.usuario}`} />
          <Chip fuerte texto={t.amigos.aceptar} etiqueta={`${t.amigos.aceptar}: ${s.usuario}`} ocupado={responder.isPending} testID={`aceptar-${s.usuario}`}
            alTocar={() => responder.mutate({ usuario: s.usuario, aceptar: true }, { onError: (err) => setAviso(errorDeAmigos(err)) })} />
        </View>
      ))}
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
    </Vidrio></View>
  );
}

function Buscar({ yo, liga }: { yo: string; liga: string | null }) {
  const abrir = useAbrirFicha();
  const [texto, setTexto] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const buscar = async () => {
    setBuscando(true); setAviso(null);
    try {
      const hallado = await buscarPersona(texto);
      if (hallado) { abrir(hallado, liga); setTexto(""); } else setAviso(t.amigos.sinNadie);
    } catch (err) { setAviso(errorDeAmigos(err)); }
    setBuscando(false);
  };
  return (
    <Vidrio style={e.caja}>
      <Text style={e.etiqueta}>{t.amigos.agregar}</Text>
      <View style={e.renglon}>
        <TextInput value={texto} onChangeText={(v) => { setTexto(v.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20)); setAviso(null); }} placeholder={t.amigos.buscarAyuda} placeholderTextColor={color.tinta3}
          autoCapitalize="none" autoCorrect={false} maxLength={20} returnKeyType="search" onSubmitEditing={() => texto.length >= 3 && void buscar()} style={e.campo} accessibilityLabel={t.amigos.buscarAyuda} testID="amigos-buscar" />
        <View style={{ width: 104 }}><Boton papel="oscuro" texto={t.amigos.buscar} deshabilitado={texto.length < 3} ocupado={buscando} alPulsar={() => void buscar()} testID="amigos-buscar-ir" /></View>
      </View>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="amigos-aviso">{aviso}</Text> : null}
      <Pressable onPress={() => void compartir(`${t.amigos.mensajeUsuario} ${yo}`).then(setCopiado)} style={e.enlace} accessibilityRole="button" testID="amigos-compartir">
        <Text style={e.enlaceTexto}>{copiado ? t.amigos.copiado : `${t.amigos.compartirUsuario}: ${yo}`}</Text>
      </Pressable>
    </Vidrio>
  );
}

/** La barra del cara a cara: verde lo ganado, gris lo empatado, rojo lo perdido. */
function Barra({ g, e: emp, p }: { g: number; e: number; p: number }) {
  const total = g + emp + p;
  if (total === 0) return <View style={[e.barra, e.barraVacia]} />;
  return (
    <View style={e.barra} accessibilityLabel={`${t.amigos.ganadas} ${g}, ${t.amigos.empatadas} ${emp}, ${t.amigos.perdidas} ${p}`}>
      {g ? <View style={{ flex: g, backgroundColor: "#1FA35C" }} /> : null}
      {emp ? <View style={{ flex: emp, backgroundColor: "#CFCBD8" }} /> : null}
      {p ? <View style={{ flex: p, backgroundColor: "#E5484D" }} /> : null}
    </View>
  );
}

/** Una celda de la rejilla: arriba el Blobatar y la diferencia de puntos; luego nombre, puntos y el cara a cara. */
function Tarjeta({ a, misPuntos, alAbrir }: { a: Amigo; misPuntos: number; alAbrir: () => void }) {
  const jugadas = a.ganadas + a.empatadas + a.perdidas;
  const dif = misPuntos - a.puntos;
  return (
    <Pressable onPress={alAbrir} style={({ pressed }) => [e.tarjeta, pressed && e.tarjetaPulsada]} accessibilityRole="button" accessibilityLabel={`${t.amigos.caraACara}: ${a.usuario}`} testID={`amigo-${a.usuario}`}>
      <View style={e.tarjetaArriba}>
        <Blobatar usuario={a.usuario} semilla={a.semilla} tamano={36} />
        {a.juega ? <View style={[e.dif, dif > 0 ? e.difMas : dif < 0 ? e.difMenos : null]}><Text style={[e.difTexto, dif > 0 ? e.difMasTexto : dif < 0 ? e.difMenosTexto : null]}>{dif > 0 ? `+${dif}` : dif < 0 ? `−${-dif}` : "="}</Text></View> : null}
      </View>
      <View style={e.medio}>
        <Text style={e.nombre} numberOfLines={1}>{a.usuario}</Text>
        <Text style={e.tenue} numberOfLines={1}>{a.juega ? `${a.puntos} ${t.amigos.pts} · ${a.exactos} ${t.persona.exactos.toLowerCase()}` : t.amigos.noJuega}</Text>
      </View>
      <Barra g={a.ganadas} e={a.empatadas} p={a.perdidas} />
      <Text style={e.tenue} numberOfLines={2}>{jugadas === 0 ? t.amigos.sinJornadas : `${t.amigos.caraACara}: ${a.ganadas}–${a.empatadas}–${a.perdidas}`}</Text>
    </Pressable>
  );
}

/** Los amigos de dos en dos, en un solo vidrio (como los partidos de Pronos). Con número impar, la última celda queda vacía. */
function RejillaAmigos({ amigos, misPuntos, alAbrir }: { amigos: Amigo[]; misPuntos: number; alAbrir: (a: Amigo) => void }) {
  const filas: [Amigo, Amigo | undefined][] = [];
  for (let i = 0; i < amigos.length; i += 2) filas.push([amigos[i]!, amigos[i + 1]]);
  return (
    <Vidrio style={e.rejilla}>
      <View testID="amigos-lista">
        {filas.map(([a, b], i) => (
          <View key={a.usuario} style={[e.renglonRejilla, i > 0 && e.lineaRejilla]}>
            <View style={e.celda}><Tarjeta a={a} misPuntos={misPuntos} alAbrir={() => alAbrir(a)} /></View>
            <View style={e.divisor} />
            <View style={e.celda}>{b ? <Tarjeta a={b} misPuntos={misPuntos} alAbrir={() => alAbrir(b)} /> : null}</View>
          </View>
        ))}
      </View>
    </Vidrio>
  );
}

function Detalle({ a, liga, alCerrar, alQuitar }: { a: Amigo; liga: string | null; alCerrar: () => void; alQuitar: () => void }) {
  const cara = useCaraACara(a.usuario, liga);
  const abrir = useAbrirFicha();
  const [confirma, setConfirma] = useState(false);
  const c = cara.data;
  if (confirma) return (
    <>
      <Text style={e.titulo} numberOfLines={2}>{t.amigos.quitarSeguro} {a.usuario}?</Text>
      <Text style={e.nota}>{t.amigos.quitarNota}</Text>
      <View style={e.renglon}>
        <View style={e.mitad}><Boton papel="claro" texto={t.amigos.cancelar} alPulsar={() => setConfirma(false)} /></View>
        <View style={e.mitad}><Boton papel="oscuro" texto={t.amigos.siQuitar} alPulsar={alQuitar} testID="amigo-quitar-confirmar" /></View>
      </View>
    </>
  );
  return (
    <>
      <View style={e.fila}>
        <Blobatar usuario={a.usuario} semilla={a.semilla} tamano={44} />
        <View style={e.medio}><Text style={e.titulo} numberOfLines={1}>{a.usuario}</Text>{c?.liga ? <Text style={e.tenue}>{t.amigos.caraACara} · {c.liga}</Text> : null}</View>
      </View>
      {cara.isPending ? <ActivityIndicator color={color.magenta} style={{ marginVertical: 20 }} /> : !c ? <Text style={e.nota}>{t.aviso.sinConexion}</Text> : (
        <>
          <View style={e.cifras} testID="cara-cifras">
            {([[c.ganadas, t.amigos.ganadas], [c.empatadas, t.amigos.empatadas], [c.perdidas, t.amigos.perdidas]] as const).map(([n, rotulo]) => (
              <View key={rotulo} style={e.cifra}><Text style={e.cifraValor}>{n}</Text><Text style={e.tenue} numberOfLines={1}>{rotulo}</Text></View>
            ))}
          </View>
          <Barra g={c.ganadas} e={c.empatadas} p={c.perdidas} />
          {c.jornadas.length === 0 ? <Text style={e.nota}>{t.amigos.sinJornadas}</Text> : (
            <View>
              <View style={[e.jornada, e.jornadaCab]}><Text style={[e.tenue, e.medio]}>{t.amigos.jornadasJuntos}</Text><Text style={[e.tenue, e.col]}>{t.amigos.tu}</Text><Text style={[e.tenue, e.col]} numberOfLines={1}>{a.usuario}</Text></View>
              {c.jornadas.map((j) => (
                <View key={j.nombre} style={[e.jornada, e.linea]}>
                  <Text style={[e.jornadaNombre, e.medio]} numberOfLines={1}>{j.nombre}</Text>
                  <Text style={[e.col, e.puntos, j.mios > j.suyos && e.gana]}>{j.mios}</Text>
                  <Text style={[e.col, e.puntos, j.suyos > j.mios && e.gana]}>{j.suyos}</Text>
                </View>
              ))}
            </View>
          )}
          {c.uep ? <Text style={e.nota} testID="cara-uep">{t.amigos.uep} · {c.uep.jornada}: {t.amigos.eligio} {c.uep.equipo} · {c.uep.resultado === "gano" ? t.amigos.gano : c.uep.resultado === "fallo" ? t.amigos.fallo : t.amigos.enJuego}</Text> : null}
        </>
      )}
      <View style={e.renglon}>
        <View style={e.mitad}><Boton papel="claro" texto={t.amigos.verFicha} alPulsar={() => { alCerrar(); abrir(a.usuario, liga); }} testID="amigo-ficha" /></View>
        <View style={e.mitad}><Boton papel="texto" texto={t.amigos.quitar} alPulsar={() => setConfirma(true)} testID="amigo-quitar" /></View>
      </View>
    </>
  );
}

function Otros({ d }: { d: MisAmigos }) {
  const pedir = usePedirAmistad(), quitar = useQuitarAmistad();
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      {d.sugerencias.length ? (
        <View testID="amigos-sugerencias"><Vidrio style={e.caja}>
          <Text style={e.etiqueta}>{t.amigos.sugerencias}</Text>
          {d.sugerencias.map((s, i) => (
            <View key={s.usuario} style={[e.fila, i > 0 && e.linea]}>
              <Blobatar usuario={s.usuario} semilla={s.semilla} tamano={30} />
              <View style={e.medio}><Text style={e.nombre} numberOfLines={1}>{s.usuario}</Text><Text style={e.tenue} numberOfLines={1}>{t.amigos.estaEn} {s.grupo}</Text></View>
              <Chip fuerte texto={t.amigos.agregar} etiqueta={`${t.amigos.agregar}: ${s.usuario}`} ocupado={pedir.isPending} testID={`sugerido-${s.usuario}`}
                alTocar={() => pedir.mutate(s.usuario, { onSuccess: () => setAviso(null), onError: (err) => setAviso(errorDeAmigos(err)) })} />
            </View>
          ))}
          {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
        </Vidrio></View>
      ) : null}
      {d.enviadas.length ? (
        <View testID="amigos-enviadas"><Vidrio style={e.caja}>
          <Text style={e.etiqueta}>{t.amigos.enviadas} · {d.enviadas.length}</Text>
          {d.enviadas.map((s, i) => (
            <View key={s.usuario} style={[e.fila, i > 0 && e.linea]}>
              <Blobatar usuario={s.usuario} semilla={s.semilla} tamano={30} />
              <View style={e.medio}><Text style={e.nombre} numberOfLines={1}>{s.usuario}</Text><Text style={e.tenue}>{t.amigos.esperando}</Text></View>
              <Chip texto={t.amigos.cancelar} etiqueta={`${t.amigos.cancelarSolicitud}: ${s.usuario}`} ocupado={quitar.isPending} alTocar={() => quitar.mutate(s.usuario)} testID={`cancelar-${s.usuario}`} />
            </View>
          ))}
        </Vidrio></View>
      ) : null}
    </>
  );
}

export function Amigos({ yo }: { yo: string }) {
  const [liga, setLiga] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<Amigo | null>(null);
  const lista = useMisAmigos(liga);
  const quitar = useQuitarAmistad();
  const d = lista.data;
  if (lista.isPending) return <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />;
  if (!d) return <Text style={e.error}>{t.aviso.sinConexion}</Text>;
  return (
    <View style={e.grupo} testID="yo-amigos">
      <Recibidas lista={d.recibidas} />
      <Buscar yo={yo} liga={d.liga} />
      {d.amigos.length === 0 ? (
        <View testID="amigos-vacio"><Vidrio style={e.caja}><Text style={e.nombre}>{t.amigos.vacio}</Text><Text style={e.nota}>{t.amigos.vacioNota}</Text></Vidrio></View>
      ) : (
        <>
          {d.ligas.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.ligas} accessibilityRole="tablist">
              {d.ligas.map((l) => (
                <Pressable key={l.clave} onPress={() => setLiga(l.clave)} style={[e.liga, d.liga === l.clave && e.ligaElegida]} accessibilityRole="tab" accessibilityState={{ selected: d.liga === l.clave }} testID={`amigos-liga-${l.clave}`}>
                  <Text style={[e.ligaTexto, d.liga === l.clave && e.ligaTextoElegida]}>{l.nombre}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : d.liga_nombre ? <Text style={[e.etiqueta, { paddingHorizontal: 6 }]}>{d.liga_nombre}</Text> : null}
          <RejillaAmigos amigos={d.amigos} misPuntos={d.mis_puntos} alAbrir={setAbierto} />
        </>
      )}
      <Otros d={d} />
      <Hoja visible={!!abierto} alCerrar={() => setAbierto(null)} testID="hoja-cara">
        {abierto ? <Detalle key={abierto.usuario} a={abierto} liga={d.liga} alCerrar={() => setAbierto(null)}
          // La hoja se cierra ANTES de quitar: si siguiera abierta, volvería a pedir un cara a cara que ya no existe.
          alQuitar={() => { const u = abierto.usuario; setAbierto(null); quitar.mutate(u); }} /> : null}
      </Hoja>
    </View>
  );
}

const e = StyleSheet.create({
  grupo: { gap: 10 },
  caja: { padding: 14, borderRadius: 20, gap: 8 },
  cajaAviso: { borderWidth: 1.5, borderColor: color.magenta },
  rejilla: { borderRadius: 20 },
  renglonRejilla: { flexDirection: "row", alignItems: "stretch" },
  lineaRejilla: { borderTopWidth: 1, borderTopColor: color.linea },
  celda: { flex: 1, minWidth: 0 },
  divisor: { width: 1, marginVertical: 12, backgroundColor: color.linea },
  tarjeta: { flex: 1, padding: 12, gap: 7 },
  tarjetaPulsada: { backgroundColor: color.velo },
  tarjetaArriba: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea, paddingTop: 8 },
  medio: { flex: 1, minWidth: 0, gap: 1 },
  nombre: { fontFamily: fuente.textoFuerte, fontSize: 15, color: color.tinta },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, lineHeight: 16, color: color.tinta2 },
  nota: { fontFamily: fuente.texto, fontSize: 12.5, lineHeight: 18, color: color.tinta2 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  mitad: { flex: 1, minWidth: 0 },
  campo: { flex: 1, height: 48, borderRadius: radio.campo, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff", paddingHorizontal: 14, fontFamily: fuente.textoMedio, fontSize: 16, color: color.tinta },
  enlace: { minHeight: 36, justifyContent: "center" },
  enlaceTexto: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.magentaTinta },
  chip: { paddingHorizontal: 12, minHeight: 36, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.velo },
  chipFuerte: { backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 12, color: color.tinta },
  chipTextoFuerte: { color: "#fff" },
  barra: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", gap: 2 },
  barraVacia: { backgroundColor: color.velo },
  dif: { minWidth: 38, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radio.pildora, backgroundColor: color.velo, alignItems: "center" },
  difTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  difMas: { backgroundColor: "#DDF3E6" }, difMasTexto: { color: "#0E6B39" },
  difMenos: { backgroundColor: "#FDE7E8" }, difMenosTexto: { color: color.rojoTinta },
  ligas: { gap: 6, paddingHorizontal: 2 },
  liga: { paddingHorizontal: 14, minHeight: 36, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.velo },
  ligaElegida: { backgroundColor: color.tinta },
  ligaTexto: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.tinta },
  ligaTextoElegida: { color: "#fff" },
  cifras: { flexDirection: "row", gap: 8 },
  cifra: { flex: 1, minWidth: 0, padding: 10, borderRadius: 14, backgroundColor: color.velo, gap: 2 },
  cifraValor: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, fontVariant: ["tabular-nums"] },
  jornada: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 34 },
  jornadaCab: { minHeight: 24 },
  jornadaNombre: { fontFamily: fuente.textoMedio, fontSize: 13, color: color.tinta },
  col: { width: 64, textAlign: "right" },
  puntos: { fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta2, fontVariant: ["tabular-nums"] },
  gana: { color: color.tinta, fontFamily: fuente.textoNegro },
});
