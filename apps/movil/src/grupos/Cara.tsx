/**
 * La cara de un grupo, en sus dos tamaños (031, variante B):
 *   CaraGrupo    → el cuadro de las filas, la vista por código y la invitación.
 *   FondoGrupo   → lo que llena una caja ancha: la portada de dentro y las tarjetas del catálogo.
 * Orden: la foto aprobada, si no la portada de la casa, si no la sigla con su color.
 * El cuadro sale del centro de la misma imagen ancha: no hay segundo recorte.
 */
import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { fuente } from "@/tema";
import { siglaDe } from "./datos";
import { esPortada, PortadaCasa } from "./portadas";

export type ConCara = { nombre: string; imagen?: string | null; portada?: string | null };

/** Llena su caja con la imagen del grupo. `local` es la foto que se está revisando. */
export function FondoGrupo({ g, local, siglaGrande = 0 }: { g: ConCara; local?: string | null; siglaGrande?: number }) {
  const [fallo, setFallo] = useState(false);
  const uri = local ?? (!fallo ? g.imagen : null);
  if (uri) return <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFallo(true)} accessibilityIgnoresInvertColors accessible={false} />;
  if (esPortada(g.portada)) return <PortadaCasa clave={g.portada} />;
  const s = siglaDe(g.nombre);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: s.tono, alignItems: "flex-end", justifyContent: "center", paddingRight: 18, overflow: "hidden" }]}>
      {/* Un brillo encima del color, para que la portada sin foto no sea un bloque plano. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "#fff", opacity: 0.12, transform: [{ skewX: "-24deg" }, { translateX: 120 }] }]} />
      {siglaGrande ? <Text style={{ fontFamily: fuente.titulo, fontSize: siglaGrande, color: "#fff", opacity: 0.28, letterSpacing: -3 }}>{s.letras}</Text> : null}
    </View>
  );
}

export function CaraGrupo({ g, tamano = 42 }: { g: ConCara; tamano?: number }) {
  const conImagen = !!g.imagen || esPortada(g.portada);
  const s = siglaDe(g.nombre);
  return (
    <View style={{ width: tamano, height: tamano, borderRadius: tamano * 0.3, overflow: "hidden", backgroundColor: s.tono, alignItems: "center", justifyContent: "center" }}>
      {conImagen ? <FondoGrupo g={g} /> : <Text style={{ fontFamily: fuente.titulo, fontSize: tamano * 0.38, color: "#fff", letterSpacing: -0.5 }}>{s.letras}</Text>}
    </View>
  );
}
