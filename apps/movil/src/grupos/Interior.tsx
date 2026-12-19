/**
 * Las pestañas de un grupo de quiniela y la de miembros.
 *   Tabla    → la temporada: una columna por jornada y el total.
 *   Jornada  → la misma tabla, con una columna por partido; si la jornada ya
 *              terminó, arriba va su podio. Lo ajeno se ve cuando empieza el partido.
 *   Miembros → quiénes están, invitar con el código y lo que puede quien administra.
 */
import { calificar } from "@jaffett23/reglas";
import { type ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { InvitarAmigos } from "@/amigos/EnGrupos";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { useNombre } from "@/persona/datos";
import { Cara } from "@/persona/Persona";
import { Blobatar } from "@/ui/Blobatar";
import { Boton } from "@/ui/Boton";
import { Chispa } from "@/ui/Chispa";
import { Segmento } from "@/ui/Segmento";
import { Corazones } from "@/ui/Corazones";
import { Vidrio } from "@/ui/Vidrio";
import { ContadorVidas } from "./CrearUep";
import { compartir, type Grupo, type JornadaGrupo, type Miembro, type PartidoGrupo, type TablaGrupo, useEditarGrupo, useSalir } from "./datos";
import { type FilaMatriz, Matriz, Podio } from "./Matriz";
import { HojaSacar, Movimientos } from "./Sacar";
import { textoInvitacion } from "./enlace";

const corta = (nombre: string) => nombre.match(/^(\S)\S*\s+(\d+)$/)?.slice(1).join("") ?? nombre.slice(0, 3);
/** Puesto con empates: quien iguala la cifra comparte lugar. */
function conPuesto<T extends { total: number }>(filas: T[]): (T & { puesto: number })[] {
  return filas.map((f, i) => ({ ...f, puesto: 1 + filas.findIndex((x) => x.total === f.total) + 0 * i }));
}

export function TablaTemporada({ tabla, cargando }: { tabla: TablaGrupo | null | undefined; cargando: boolean }) {
  if (cargando) return <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />;
  if (!tabla) return <Text style={e.vacio}>{t.aviso.sinConexion}</Text>;
  const filas: FilaMatriz[] = conPuesto(tabla.filas).map((f) => ({
    usuario: f.usuario, es_ia: f.es_ia, semilla: f.semilla, soy_yo: f.soy_yo, puesto: f.puesto, total: f.total,
    celdas: tabla.jornadas.map((j) => <Text key={j.id} style={e.cifra}>{f.por_jornada[String(j.id)]?.[0] ?? "·"}</Text>),
  }));
  return (
    <View style={e.caja} testID="grupo-tabla">
      <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.grupos.temporada}</Text><Text style={e.tenue}>{tabla.jornadas.length > 6 ? t.grupos.desliza : ""}</Text></View>
      <Matriz columnas={tabla.jornadas.map((j) => ({ clave: String(j.id), titulo: corta(j.nombre) }))} filas={filas} rotuloTotal={t.liga.total} rotuloGente={`${filas.length} ${filas.length === 1 ? t.liga.jugador : t.liga.jugadores}`} alFinal />
    </View>
  );
}

function puntosDe(p: PartidoGrupo, local: number, visitante: number, guardados: number | null): number | null {
  if (guardados != null) return guardados;
  if (p.goles_local == null || p.goles_visitante == null) return null;
  return calificar(p.goles_local, p.goles_visitante, local, visitante, p.penales).total;
}

/** Lo que cada quien lleva en la jornada mientras se juega: lo calificado y lo que marca el partido ahora. */
export function puntosEnVivo(jornada: JornadaGrupo | null | undefined): Record<string, number> {
  const r: Record<string, number> = {};
  for (const p of jornada?.partidos ?? []) {
    if (p.estatus === "cancelado" || !p.empezo) continue;
    for (const m of p.marcadores ?? []) r[m.usuario] = (r[m.usuario] ?? 0) + (puntosDe(p, m.local, m.visitante, m.puntos) ?? 0);
  }
  return r;
}

/** `pozo` es lo que la jornada enseña del Pozo Social: la franja de arriba, su columna y la nota de abajo. */
type PozoEnTabla = { franja: ReactNode; celda: ((usuario: string) => ReactNode) | null; nota: string | null };
export function TablaJornada({ jornada, tabla, jornadaId, cargando, pozo }: { jornada: JornadaGrupo | null | undefined; tabla: TablaGrupo | null | undefined; jornadaId: number | null; cargando: boolean; pozo?: PozoEnTabla }) {
  if (cargando || !tabla) return <ActivityIndicator color={color.magenta} style={{ marginTop: 30 }} />;
  if (!jornada) return <Text style={e.vacio}>{t.home.sinJornada}</Text>;
  const terminada = tabla.jornadas.find((j) => j.id === jornadaId)?.terminada ?? false;
  const partidos = jornada.partidos.filter((p) => p.estatus !== "cancelado");
  const empezo = partidos.some((p) => p.empezo);
  // Los puntos de la jornada: lo calificado y, mientras se juega, lo que cada quien lleva.
  const base = tabla.filas.map((f) => {
    let total = 0;
    const celdas = partidos.map((p) => {
      const m = p.marcadores?.find((x) => x.usuario === f.usuario);
      if (!p.empezo) return <Text key={p.partido_id} style={e.punto}>·</Text>;
      if (!m) return <Text key={p.partido_id} style={e.sin}>–</Text>;
      const pts = puntosDe(p, m.local, m.visitante, m.puntos);
      total += pts ?? 0;
      return (
        <View key={p.partido_id} style={[e.pick, pts === 3 && e.pick3, pts != null && pts > 0 && pts < 3 && e.pickAlgo]}>
          <Text style={[e.pickTexto, pts === 3 && e.pickTexto3]}>{m.local}–{m.visitante}</Text>
        </View>
      );
    });
    return { ...f, total, celdas };
  }).sort((a, b) => b.total - a.total || a.usuario.localeCompare(b.usuario));
  const filas: FilaMatriz[] = conPuesto(base).map((f) => (pozo?.celda ? { ...f, extra: pozo.celda(f.usuario) } : f));
  const columnas = partidos.map((p) => ({
    clave: String(p.partido_id),
    titulo: (
      <View style={e.colPartido}>
        <Text style={e.colEquipo}>{p.local}</Text>
        <Text style={[e.colMarcador, p.estatus === "en_curso" && { color: color.magentaTinta }]}>{p.empezo && p.goles_local != null ? `${p.goles_local}–${p.goles_visitante}` : "vs"}</Text>
        <Text style={e.colEquipo}>{p.visitante}</Text>
      </View>
    ),
  }));
  return (
    <View style={e.caja} testID="grupo-jornada">
      {terminada ? <Podio filas={filas} /> : null}
      {pozo?.franja ?? null}
      <View style={e.rotulo}>
        <Text style={e.rotuloTexto}>{terminada ? t.grupos.jornadaTerminada : empezo ? t.grupos.jornadaEnJuego : t.grupos.jornadaPorJugar}</Text>
        <Text style={e.tenue}>{t.grupos.seVeAlEmpezar}</Text>
      </View>
      <Matriz columnas={columnas} filas={filas} rotuloTotal={t.home.pts} rotuloGente={`${filas.length} ${filas.length === 1 ? t.liga.jugador : t.liga.jugadores}`} ancho={46} altoCab={46}
        extra={pozo?.celda ? { titulo: <Chispa tono={color.magenta} tamano={12} />, ancho: 46 } : undefined} />
      {pozo?.nota ? <Text style={e.tenue}>{pozo.nota}</Text> : null}
      {!empezo ? <Text style={e.tenue}>{partidos.reduce((s, p) => s + p.llenaron, 0)} {t.grupos.marcadoresLlenos}</Text> : null}
    </View>
  );
}

export function Miembros({ g, alSalir }: { g: Grupo; alSalir: () => void }) {
  const editar = useEditarGrupo();
  const salir = useSalir();
  const nombreDe = useNombre();
  const [nombre, setNombre] = useState(g.nombre);
  const [copiado, setCopiado] = useState(false);
  const [confirma, setConfirma] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aSacar, setASacar] = useState<Miembro | null>(null);
  const [vidas, setVidas] = useState<number | null>(null);
  const vidasVal = vidas ?? g.uep_vidas ?? 5;
  const guardarVidas = () => editar.mutate({ grupo: g.id, vidas: vidasVal }, {
    onSuccess: () => setVidas(null),
    onError: (err) => { setVidas(null); setAviso(String((err as { message?: string })?.message ?? "").includes("grupo_empezado") ? t.gruposUep.errEmpezado : t.gruposUep.errVidas); },
  });
  const humanos = g.miembros.filter((m) => !m.es_ia).length;
  const hayIa = g.miembros.some((m) => m.es_ia);
  return (
    <View style={e.caja} testID="grupo-miembros">
      <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.grupos.miembrosTitulo}</Text><Text style={e.tenue}>{humanos} {t.uep.de} 100</Text></View>
      <Vidrio style={e.lista}>
        {g.miembros.map((m, i) => (
          <View key={m.usuario} style={[e.miembro, i > 0 && e.linea, m.soy_yo && e.yo]}>
            <Cara usuario={m.usuario} semilla={m.semilla} esIa={m.es_ia} tamano={26} />
            <Text style={[e.miembroNombre, m.soy_yo && e.textoYo]} numberOfLines={1}>{nombreDe(m.usuario)}</Text>
            {m.es_ia ? <View style={e.ia}><Text style={e.iaTexto}>IA</Text></View> : null}
            <View style={{ flex: 1 }} />
            {m.es_admin ? <Text style={e.tenue}>{t.grupos.administra}</Text> : null}
            {g.soy_admin && !m.es_ia && !m.soy_yo ? (
              m.protegido
                ? <Text style={e.tenue} testID={`protegido-${m.usuario}`}>{t.grupos.enPodio}</Text>
                : <Pressable onPress={() => setASacar(m)} style={e.sacar} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t.grupos.sacarA} ${m.usuario}`} testID={`sacar-${m.usuario}`}>
                    <Text style={e.sacarTexto}>{t.grupos.sacar}</Text>
                  </Pressable>
            ) : null}
          </View>
        ))}
      </Vidrio>
      {g.soy_admin && g.miembros.some((m) => m.protegido && !m.soy_yo) ? <Text style={[e.tenue, { paddingHorizontal: 6 }]}>{t.grupos.podioNota}</Text> : null}
      <Movimientos g={g} />
      <HojaSacar g={g} miembro={aSacar} alCerrar={() => setASacar(null)} />
      {g.soy_miembro ? <InvitarAmigos grupo={g.id} /> : null}
      {g.codigo ? <Boton texto={copiado ? t.grupos.copiado : `${t.grupos.invitarCon} ${g.codigo}`} alPulsar={() => void compartir(textoInvitacion(g.nombre, g.codigo!)).then(setCopiado)} testID="grupo-invitar" /> : null}

      {g.soy_admin ? (
        <>
          <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.grupos.administrar}</Text><Text style={e.tenue}>{t.grupos.soloAdmin}</Text></View>
          <Vidrio style={e.admin}>
            <Text style={e.etiqueta}>{t.grupos.nombre}</Text>
            <View style={e.renglon}>
              <TextInput value={nombre} onChangeText={setNombre} maxLength={40} style={e.campo} autoCorrect={false} accessibilityLabel={t.grupos.nombre} testID="grupo-nombre" />
              <View style={{ width: 110 }}><Boton papel="oscuro" texto={t.grupos.guardar} deshabilitado={nombre.trim().length < 3 || nombre.trim() === g.nombre} ocupado={editar.isPending}
                alPulsar={() => editar.mutate({ grupo: g.id, nombre: nombre.trim() }, { onError: () => setAviso(t.grupos.errNombre) })} testID="grupo-guardar" /></View>
            </View>
            <Text style={e.etiqueta}>{t.grupos.quienEntra}</Text>
            <Segmento<"privado" | "publico"> opciones={[["privado", t.grupos.privado], ["publico", t.grupos.publico]]} valor={g.publico ? "publico" : "privado"} alCambiar={(v) => editar.mutate({ grupo: g.id, publico: v === "publico" })} />
            <Text style={e.etiqueta}>{t.grupos.pronos}</Text>
            <Segmento<"si" | "no"> opciones={[["si", t.grupos.pronosSi], ["no", t.grupos.pronosNo]]} valor={g.con_ia ? "si" : "no"} alCambiar={(v) => editar.mutate({ grupo: g.id, conIa: v === "si" })} />
            {g.con_ia && !hayIa ? <Text style={e.tenue}>{t.grupos.pronosAun}</Text> : null}
            {g.modalidad === "ultimo_en_pie" && g.uep_vidas != null ? (
              <>
                <Text style={e.etiqueta}>{t.gruposUep.vidas}</Text>
                {g.vidas_editables ? (
                  <>
                    <ContadorVidas valor={vidasVal} alCambiar={setVidas} ocupado={editar.isPending} />
                    {vidasVal !== g.uep_vidas ? <Boton papel="oscuro" texto={t.grupos.guardar} ocupado={editar.isPending} alPulsar={guardarVidas} testID="vidas-guardar" /> : null}
                  </>
                ) : (
                  <View style={e.vidasFijas} testID="vidas-fijas">
                    <Text style={e.vidasCifra}>{g.uep_vidas}</Text>
                    <Corazones vidas={g.uep_vidas} base={g.uep_vidas} tamano={15} />
                    <View style={{ flex: 1 }} />
                    <Text style={e.tenue}>{t.gruposUep.vidasFijas}</Text>
                  </View>
                )}
              </>
            ) : null}
            <Text style={e.tenue}>{t.grupos.fijos}</Text>
          </Vidrio>
        </>
      ) : null}
      {aviso ? <Text style={e.error}>{aviso}</Text> : null}
      {g.soy_miembro ? (
        confirma ? (
          <View style={e.confirma}>
            <Text style={e.confirmaTexto}>{g.soy_admin && humanos > 1 ? t.grupos.salirAdmin : humanos === 1 ? t.grupos.salirUltimo : t.grupos.salirSeguro}</Text>
            <View style={e.renglon}>
              <View style={{ flex: 1 }}><Boton papel="claro" texto={t.grupos.cancelar} alPulsar={() => setConfirma(false)} /></View>
              <View style={{ flex: 1 }}><Boton papel="oscuro" texto={t.grupos.salir} ocupado={salir.isPending} alPulsar={() => salir.mutate(g.id, { onSuccess: alSalir })} testID="grupo-salir-confirmar" /></View>
            </View>
          </View>
        ) : <Boton papel="claro" texto={t.grupos.salirDelGrupo} alPulsar={() => setConfirma(true)} testID="grupo-salir" />
      ) : null}
    </View>
  );
}

const e = StyleSheet.create({
  caja: { gap: 10 },
  rotulo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6, gap: 8 },
  rotuloTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  vacio: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2, textAlign: "center", marginTop: 24 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, textAlign: "center" },
  cifra: { fontFamily: fuente.texto, fontSize: 12.5, color: color.tinta2, fontVariant: ["tabular-nums"] },
  punto: { fontFamily: fuente.texto, fontSize: 14, color: color.tinta3 },
  sin: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta3 },
  pick: { minWidth: 36, paddingVertical: 3, borderRadius: 8, alignItems: "center", backgroundColor: color.velo },
  pickAlgo: { backgroundColor: "#E1EEFC" },
  pick3: { backgroundColor: color.magenta },
  pickTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: color.tinta, fontVariant: ["tabular-nums"] },
  pickTexto3: { color: "#fff" },
  colPartido: { alignItems: "center" },
  colEquipo: { fontFamily: fuente.textoNegro, fontSize: 9, color: color.tinta2 },
  colMarcador: { fontFamily: fuente.titulo, fontSize: 11, color: color.tinta, fontVariant: ["tabular-nums"] },
  lista: { paddingVertical: 4, paddingHorizontal: 4, borderRadius: 20 },
  miembro: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 8 },
  miembroNombre: { fontFamily: fuente.textoFuerte, fontSize: 13.5, color: color.tinta, flexShrink: 1 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  yo: { backgroundColor: "#FDEAF4", borderRadius: 12 },
  textoYo: { color: color.magentaTinta, fontFamily: fuente.textoNegro },
  ia: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, backgroundColor: color.lima },
  iaTexto: { fontFamily: fuente.textoNegro, fontSize: 9, color: color.limaTinta },
  sacar: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radio.pildora, backgroundColor: "#FDE7E8" },
  sacarTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.rojoTinta },
  admin: { padding: 14, borderRadius: 20, gap: 8 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3, marginTop: 4 },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  vidasFijas: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 16, backgroundColor: color.velo },
  vidasCifra: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, fontVariant: ["tabular-nums"] },
  campo: { flex: 1, height: 48, borderRadius: radio.campo, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff", paddingHorizontal: 14, fontFamily: fuente.textoMedio, fontSize: 16, color: color.tinta },
  confirma: { padding: 14, borderRadius: 18, backgroundColor: "#FDE7E8", gap: 10 },
  confirmaTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.rojoTinta },
});
