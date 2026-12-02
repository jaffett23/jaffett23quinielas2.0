/**
 * El paso obligatorio para quien tiene sesión y todavía no tiene perfil:
 * la primera vez con Google o Apple, o un registro que se quedó a medias.
 * No se puede cerrar: sin estos datos no hay mayoría de edad ni ranking de país.
 */
import { componerFecha, type PartesFecha, usuarioSugerido, usuarioValido, validarNacimiento } from "@jaffett23/reglas";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo23 } from "@/marca/Logo23";
import { crearPerfil, hoyLocal } from "@/sesion/acciones";
import { useSesion } from "@/sesion/Sesion";
import { color, fuente } from "@/tema";
import { t, type ClaveAviso } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Campo } from "@/ui/Campo";
import { FechaNacimiento } from "@/ui/FechaNacimiento";
import { Luces } from "@/ui/Luces";
import { type Aviso, LineaAviso } from "@/ui/Marcas23";
import { Casilla } from "@/ui/Marcas";
import { type Pais, SelectorPais } from "@/ui/SelectorPais";

export default function Completar() {
  const router = useRouter();
  const { estado, sesion, recargarPerfil, salir } = useSesion();
  const margen = useSafeAreaInsets();
  const [usuario, setUsuario] = useState(() => usuarioSugerido(sesion?.user.email ?? ""));
  const [fecha, setFecha] = useState<PartesFecha>({ dia: "", mes: "", anio: "" });
  const [pais, setPais] = useState<Pais | null>(null);
  const [terminos, setTerminos] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [malos, setMalos] = useState<string[]>([]);

  if (estado === "sin_sesion") return <Redirect href="/acceso" />;
  if (estado === "listo") return <Redirect href="/" />;

  const falla = (clave: ClaveAviso, campos: string[] = []) => { setAviso({ clave, tono: "error" }); setMalos(campos); };
  const alEntrar = async () => {
    if (!usuarioValido(usuario)) return falla("usuarioInvalido", ["usuario"]);
    const nacimiento = validarNacimiento(fecha, hoyLocal());
    if ("error" in nacimiento) return falla(nacimiento.error, ["fecha"]);
    if (!pais) return falla("faltaPais", ["pais"]);
    if (!terminos) return falla("faltanTerminos", ["terminos"]);
    setAviso(null); setMalos([]); setOcupado(true);
    const fallo = await crearPerfil({ usuario, pais: pais?.codigo ?? "", fechaNacimiento: componerFecha(fecha) ?? "", aceptaCorreos: false, aceptaAvisos: true });
    if (fallo) { setOcupado(false); return falla(fallo, fallo === "usuarioOcupado" ? ["usuario"] : []); }
    await recargarPerfil();
    setOcupado(false);
  };

  return (
    <View style={e.pantalla}>
      <Luces />
      <Logo23 />
      <View style={e.cortina} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={e.abajo} pointerEvents="box-none">
        <View style={[e.modal, { marginBottom: 14 + margen.bottom }]} accessibilityViewIsModal>
          <Text style={e.titulo} accessibilityRole="header">{t.acceso.unDatoMas}</Text>
          <Campo placeholder={t.acceso.usuario} value={usuario} error={malos.includes("usuario")} onChangeText={setUsuario} maxLength={20} testID="usuario" />
          <Text style={e.rotulo}>{t.acceso.fechaNacimiento}</Text>
          <FechaNacimiento valor={fecha} alCambiar={setFecha} error={malos.includes("fecha")} />
          <SelectorPais valor={pais} alCambiar={setPais} error={malos.includes("pais")} />
          <Casilla marcada={terminos} alCambiar={setTerminos} testID="terminos">
            {t.acceso.aceptoLos}<Text style={e.enlace} onPress={() => router.push("/legal/terminos")} accessibilityRole="link" testID="ver-terminos">{t.acceso.terminos}</Text>{t.acceso.yEl}<Text style={e.enlace} onPress={() => router.push("/legal/privacidad")} accessibilityRole="link" testID="ver-privacidad">{t.acceso.privacidad}</Text>
          </Casilla>
          <LineaAviso aviso={aviso} />
          <Boton texto={t.acceso.entrar} alPulsar={() => void alEntrar()} ocupado={ocupado} testID="entrar" />
          <Pressable onPress={() => void salir()} hitSlop={8} accessibilityRole="button" style={e.salir} testID="salir"><Text style={e.enlaceGris}>{t.acceso.salir}</Text></Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  cortina: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(12,11,18,0.3)" },
  abajo: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
  modal: { width: "100%", maxWidth: 492, marginHorizontal: 14, alignSelf: "center", padding: 18, paddingTop: 20, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.96)", gap: 12, shadowColor: "#1E0A32", shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: 20 }, elevation: 12 },
  titulo: { fontFamily: fuente.titulo, fontSize: 22, color: color.tinta, letterSpacing: -0.2 },
  rotulo: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, marginBottom: -6 },
  enlace: { fontFamily: fuente.textoFuerte, color: color.magentaTinta },
  enlaceGris: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.tinta2 },
  salir: { alignSelf: "center" },
});
