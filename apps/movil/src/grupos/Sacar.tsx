/**
 * Sacar a un miembro, con candados (migración 018).
 *   HojaSacar        → quien administra elige uno de cuatro motivos. «Inactivo»
 *                      solo se enciende si la base lo comprobó.
 *   Movimientos      → quién sacó a quién y por qué, a la vista de todo el grupo.
 *   AvisosExpulsion  → lo que ve el expulsado en la pestaña: el motivo, reclamar
 *                      y darlo por visto.
 * Los candados los pone Postgres; aquí solo se enseñan antes de tocar.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { color, fuente, radio } from "@/tema";
import { localeApp, t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { Boton } from "@/ui/Boton";
import { Vidrio } from "@/ui/Vidrio";
import { type Expulsion, type Grupo, type Miembro, MOTIVOS, type Motivo, useDescartar, useMisExpulsiones, useReadmitir, useReclamar, useSacar } from "./datos";
import { Hoja } from "./Piezas";

const fecha = (iso: string) => new Date(iso).toLocaleDateString(localeApp, { day: "numeric", month: "short" });

export function HojaSacar({ g, miembro, alCerrar }: { g: Grupo; miembro: Miembro | null; alCerrar: () => void }) {
  const sacar = useSacar();
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const cerrar = () => { alCerrar(); setMotivo(null); setAviso(null); };
  return (
    <Hoja visible={!!miembro} alCerrar={cerrar} testID="hoja-sacar">
      {miembro ? (
        <>
          <View style={e.quien}>
            <Blobatar usuario={miembro.usuario} semilla={miembro.semilla} tamano={34} />
            <Text style={e.titulo} numberOfLines={1}>{t.grupos.sacarA} {miembro.usuario}</Text>
          </View>
          <Text style={e.etiqueta}>{t.grupos.motivoTitulo}</Text>
          <View style={e.motivos} accessibilityRole="radiogroup">
            {MOTIVOS.map((m) => {
              const apagado = m === "inactivo" && !miembro.inactivo;
              const elegido = motivo === m;
              return (
                <Pressable key={m} disabled={apagado} onPress={() => { setMotivo(m); setAviso(null); }} style={[e.motivo, elegido && e.motivoElegido, apagado && e.motivoApagado]}
                  accessibilityRole="radio" accessibilityState={{ selected: elegido, disabled: apagado }} testID={`motivo-${m}`}>
                  <View style={[e.radio, elegido && e.radioElegido]}>{elegido ? <View style={e.radioPunto} /> : null}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={[e.motivoTexto, apagado && e.textoApagado]}>{t.grupos.motivo[m]}</Text>
                    {apagado ? <Text style={e.nota}>{t.grupos.inactivoNo}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Text style={e.nota}>{t.grupos.sacarNota}</Text>
          {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="sacar-error">{aviso}</Text> : null}
          <View style={e.renglon}>
            <View style={{ flex: 1 }}><Boton papel="claro" texto={t.grupos.cancelar} alPulsar={cerrar} /></View>
            <View style={{ flex: 1 }}>
              <Boton papel="oscuro" texto={t.grupos.sacar} deshabilitado={!motivo} ocupado={sacar.isPending} testID="sacar-confirmar"
                alPulsar={() => motivo && sacar.mutate({ grupo: g.id, usuario: miembro.usuario, motivo }, {
                  onSuccess: cerrar,
                  onError: (err) => {
                    const m = String((err as { message?: string })?.message ?? "");
                    setAviso(m.includes("en_podio") ? t.grupos.errPodio : m.includes("no_inactivo") ? t.grupos.errInactivo : t.grupos.errSacar);
                  },
                })} />
            </View>
          </View>
        </>
      ) : null}
    </Hoja>
  );
}

export function Movimientos({ g }: { g: Grupo }) {
  const readmitir = useReadmitir();
  const cambios = g.cambios ?? [];
  if (!g.movimientos?.length && !cambios.length) return null;
  // Sacar a alguien y cambiar las vidas (060), en una sola lista por fecha.
  const filas = [...(g.movimientos ?? []).map((m) => ({ tipo: "sacar" as const, fecha: m.fecha, m })), ...cambios.map((c) => ({ tipo: "vidas" as const, fecha: c.fecha, c }))]
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  return (
    <>
      <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.grupos.movimientos}</Text><Text style={e.tenue}>{t.grupos.aLaVista}</Text></View>
      <View testID="grupo-movimientos"><Vidrio style={e.lista}>
        {filas.map((f, i) => f.tipo === "vidas" ? (
          <View key={`vidas-${f.fecha}`} style={[e.mov, i > 0 && e.linea]} testID="mov-vidas">
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={e.movTexto}><Text style={e.fuerte}>{f.c.por ?? "—"}</Text> {t.gruposUep.cambioVidas} <Text style={e.fuerte}>{f.c.antes}</Text> {t.gruposUep.a} <Text style={e.fuerte}>{f.c.despues}</Text></Text>
              <Text style={e.tenue}>{fecha(f.fecha)}</Text>
            </View>
          </View>
        ) : (() => { const m = f.m; return (
          <View key={`${m.usuario}-${m.fecha}`} style={[e.mov, i > 0 && e.linea]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={e.movTexto}><Text style={e.fuerte}>{m.por ?? "—"}</Text> {t.grupos.saco} <Text style={e.fuerte}>{m.usuario}</Text></Text>
              <Text style={e.tenue}>{t.grupos.motivo[m.motivo]} · {fecha(m.fecha)}{m.vetado ? "" : ` · ${t.grupos.puedeVolver}`}</Text>
            </View>
            {g.soy_admin && m.vetado ? (
              <Pressable onPress={() => readmitir.mutate({ grupo: g.id, usuario: m.usuario })} style={e.chip} accessibilityRole="button" hitSlop={8} testID={`readmitir-${m.usuario}`}>
                <Text style={e.chipTexto}>{t.grupos.readmitir}</Text>
              </Pressable>
            ) : null}
          </View>
        ); })())}
      </Vidrio></View>
    </>
  );
}

export function AvisosExpulsion() {
  const avisos = useMisExpulsiones();
  const descartar = useDescartar();
  const reclamar = useReclamar();
  const [abierta, setAbierta] = useState<Expulsion | null>(null);
  const [detalle, setDetalle] = useState("");
  const cerrar = () => { setAbierta(null); setDetalle(""); };
  const lista = avisos.data ?? [];
  if (lista.length === 0) return null;
  return (
    <>
      {lista.map((x) => (
        <View key={x.id} style={e.aviso} testID={`expulsion-${x.id}`} accessibilityRole="alert">
          <Text style={e.avisoTexto}><Text style={e.fuerte}>{x.por ?? "—"}</Text> {t.grupos.teSacaron} <Text style={e.fuerte}>{x.grupo}</Text></Text>
          <Text style={e.avisoMotivo}>{t.grupos.motivo[x.motivo]} · {fecha(x.creado_en)}</Text>
          {x.levantado ? <Text style={e.avisoMotivo}>{t.grupos.yaPuedesVolver}</Text> : x.reclamado ? <Text style={e.avisoMotivo}>{t.grupos.reclamoEnviado}</Text> : null}
          <View style={e.renglon}>
            {!x.reclamado && !x.levantado ? <View style={{ flex: 1 }}><Boton papel="oscuro" texto={t.grupos.reclamar} alPulsar={() => setAbierta(x)} testID={`reclamar-${x.id}`} /></View> : null}
            <View style={{ flex: 1 }}><Boton papel="claro" texto={t.grupos.entendido} alPulsar={() => descartar.mutate(x.id)} testID={`descartar-${x.id}`} /></View>
          </View>
        </View>
      ))}
      <Hoja visible={!!abierta} alCerrar={cerrar} testID="hoja-reclamo">
        <Text style={e.titulo}>{t.grupos.reclamoTitulo}</Text>
        {abierta ? <Text style={e.nota}>{abierta.grupo} · {t.grupos.motivo[abierta.motivo]}</Text> : null}
        <Text style={e.etiqueta}>{t.grupos.reclamoAyuda}</Text>
        <TextInput value={detalle} onChangeText={setDetalle} maxLength={500} multiline style={e.campo} accessibilityLabel={t.grupos.reclamoAyuda} testID="reclamo-detalle" />
        <Text style={e.nota}>{t.grupos.reclamoNota}</Text>
        <Boton texto={t.grupos.enviarReclamo} ocupado={reclamar.isPending} testID="reclamo-enviar"
          alPulsar={() => abierta && reclamar.mutate({ id: abierta.id, detalle: detalle.trim() }, { onSuccess: cerrar })} />
      </Hoja>
    </>
  );
}

const e = StyleSheet.create({
  quien: { flexDirection: "row", alignItems: "center", gap: 10 },
  titulo: { fontFamily: fuente.titulo, fontSize: 20, color: color.tinta, letterSpacing: -0.3, flexShrink: 1 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3, marginTop: 4 },
  motivos: { gap: 6 },
  motivo: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff" },
  motivoElegido: { borderColor: color.tinta, backgroundColor: "#F4F2F8" },
  motivoApagado: { backgroundColor: "transparent" },
  motivoTexto: { fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta },
  textoApagado: { color: color.tinta3 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: color.tinta3, alignItems: "center", justifyContent: "center" },
  radioElegido: { borderColor: color.tinta },
  radioPunto: { width: 9, height: 9, borderRadius: 5, backgroundColor: color.tinta },
  nota: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta2, lineHeight: 17 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  rotulo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6, gap: 8 },
  rotuloTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  fuerte: { fontFamily: fuente.textoNegro, color: color.tinta },
  lista: { paddingVertical: 4, paddingHorizontal: 4, borderRadius: 20 },
  mov: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9, paddingHorizontal: 8 },
  movTexto: { fontFamily: fuente.texto, fontSize: 13, color: color.tinta2 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radio.pildora, backgroundColor: color.velo },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 11, color: color.tinta },
  aviso: { padding: 14, borderRadius: 18, backgroundColor: "#FDE7E8", gap: 6 },
  avisoTexto: { fontFamily: fuente.texto, fontSize: 13.5, color: color.tinta },
  avisoMotivo: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.rojoTinta },
  campo: { minHeight: 84, borderRadius: radio.campo, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff", padding: 12, fontFamily: fuente.textoMedio, fontSize: 16, color: color.tinta, textAlignVertical: "top" },
});
