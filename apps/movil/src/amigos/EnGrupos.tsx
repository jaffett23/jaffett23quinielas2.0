/**
 * Los amigos dentro de Grupos.
 *   Invitaciones  → la franja de la pestaña: quién me invitó a qué, con Entrar y Ahora no.
 *   InvitarAmigos → en Miembros: mis amigos, y a cada uno «Invitar» con un toque.
 * Aceptar es entrar con el código: valen el veto y el cupo de siempre.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CaraGrupo } from "@/grupos/Cara";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Blobatar } from "@/ui/Blobatar";
import { Boton } from "@/ui/Boton";
import { Vidrio } from "@/ui/Vidrio";
import { errorDeAmigos, useAmigosParaInvitar, useInvitaciones, useInvitarAGrupo, useResponderInvitacion } from "./datos";

export function Invitaciones({ alEntrar }: { alEntrar: (grupo: string) => void }) {
  const lista = useInvitaciones().data ?? [];
  const responder = useResponderInvitacion();
  const [aviso, setAviso] = useState<string | null>(null);
  if (lista.length === 0) return null;
  return (
    <>
      {lista.map((i) => (
        <View key={i.id} style={e.aviso} testID={`invitacion-${i.id}`} accessibilityRole="alert">
          <View style={e.renglon}>
            <CaraGrupo g={{ nombre: i.grupo, imagen: i.imagen, portada: i.portada }} tamano={40} />
            <View style={e.mitad}>
              <Text style={e.avisoTexto}><Text style={e.fuerte}>{i.de}</Text> {t.amigos.teInvitoA} <Text style={e.fuerte}>{i.grupo}</Text></Text>
              <Text style={e.avisoNota}>{i.liga} · {i.miembros} {i.miembros === 1 ? t.grupos.miembro : t.grupos.miembros}</Text>
            </View>
          </View>
          <View style={e.renglon}>
            <View style={e.mitad}><Boton papel="claro" texto={t.amigos.ahoraNo} ocupado={responder.isPending} alPulsar={() => responder.mutate({ id: i.id, aceptar: false })} testID={`invitacion-no-${i.id}`} /></View>
            <View style={e.mitad}><Boton papel="oscuro" texto={t.amigos.entrar} ocupado={responder.isPending} testID={`invitacion-si-${i.id}`}
              alPulsar={() => responder.mutate({ id: i.id, aceptar: true }, { onSuccess: (g) => { if (g) alEntrar(g); }, onError: (err) => setAviso(errorDeAmigos(err)) })} /></View>
          </View>
        </View>
      ))}
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
    </>
  );
}

export function InvitarAmigos({ grupo }: { grupo: string }) {
  const amigos = useAmigosParaInvitar(grupo, true);
  const invitar = useInvitarAGrupo();
  const [aviso, setAviso] = useState<string | null>(null);
  const lista = amigos.data ?? [];
  return (
    <>
      <View style={e.rotulo}><Text style={e.rotuloTexto}>{t.amigos.invitarAmigos}</Text></View>
      <View testID="grupo-invitar-amigos"><Vidrio style={e.lista}>
        {lista.length === 0 ? <Text style={[e.tenue, { padding: 10 }]}>{t.amigos.sinAmigosParaInvitar}</Text> : lista.map((a, i) => (
          <View key={a.usuario} style={[e.fila, i > 0 && e.linea]}>
            <Blobatar usuario={a.usuario} semilla={a.semilla} tamano={26} />
            <Text style={e.nombre} numberOfLines={1}>{a.usuario}</Text>
            {a.miembro ? <Text style={e.tenue}>{t.amigos.yaEsta}</Text> : a.vetado ? <Text style={e.tenue}>{t.amigos.noPuede}</Text> : a.invitado ? <Text style={e.tenue} testID={`invitado-${a.usuario}`}>{t.amigos.invitado}</Text> : (
              <Pressable onPress={() => invitar.mutate({ grupo, usuario: a.usuario }, { onSuccess: () => setAviso(null), onError: (err) => setAviso(errorDeAmigos(err)) })} disabled={invitar.isPending} style={e.chip} hitSlop={8}
                accessibilityRole="button" accessibilityLabel={`${t.amigos.invitar}: ${a.usuario}`} testID={`invitar-${a.usuario}`}>
                <Text style={e.chipTexto}>{t.amigos.invitar}</Text>
              </Pressable>
            )}
          </View>
        ))}
      </Vidrio></View>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite">{aviso}</Text> : null}
    </>
  );
}

const e = StyleSheet.create({
  aviso: { padding: 14, borderRadius: 18, backgroundColor: color.lima, gap: 6 },
  avisoTexto: { fontFamily: fuente.texto, fontSize: 13.5, color: "#24330A" },
  avisoNota: { fontFamily: fuente.textoFuerte, fontSize: 12, color: "#24330A" },
  fuerte: { fontFamily: fuente.textoNegro },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  mitad: { flex: 1, minWidth: 0 },
  rotulo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6 },
  rotuloTexto: { fontFamily: fuente.textoNegro, fontSize: 12.5, color: color.tinta },
  lista: { paddingVertical: 4, paddingHorizontal: 4, borderRadius: 20 },
  fila: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingVertical: 6, paddingHorizontal: 8 },
  linea: { borderTopWidth: 1, borderTopColor: color.linea },
  nombre: { flex: 1, minWidth: 0, fontFamily: fuente.textoFuerte, fontSize: 14, color: color.tinta },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, color: color.tinta2 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, paddingHorizontal: 6 },
  chip: { paddingHorizontal: 12, minHeight: 34, justifyContent: "center", borderRadius: radio.pildora, backgroundColor: color.tinta },
  chipTexto: { fontFamily: fuente.textoNegro, fontSize: 11.5, color: "#fff" },
});
