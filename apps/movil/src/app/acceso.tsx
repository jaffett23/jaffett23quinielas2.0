/**
 * JAFFETT23 · Acceso · variante «Pasos»
 * ---------------------------------------------------------------------------
 * Un tercio arriba para el 23, dos tercios abajo para entrar o registrarse.
 * El registro va en tres pasos que caben sin deslizar: cuenta, datos y avisos.
 * La sesión se guarda siempre; la mayoría de edad sale de la fecha de nacimiento.
 */
import { componerFecha, contrasenaValida, correoValido, type PartesFecha, usuarioSugerido, usuarioValido, validarNacimiento } from "@jaffett23/reglas";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Logo23, TIEMPOS_LOGO } from "@/marca/Logo23";
import { cambiarContrasena, confirmarCodigo, crearPerfil, entrar, entrarCon, hoyLocal, recuperar, registrar } from "@/sesion/acciones";
import { useSesion } from "@/sesion/Sesion";
import { asentar, color, fuente, radio } from "@/tema";
import { t, type ClaveAviso } from "@/textos";
import { Boton } from "@/ui/Boton";
import { Campo } from "@/ui/Campo";
import { FechaNacimiento } from "@/ui/FechaNacimiento";
import { Luces } from "@/ui/Luces";
import { type Aviso, IconoApple, IconoGoogle, LineaAviso } from "@/ui/Marcas23";
import { Casilla, Interruptor } from "@/ui/Marcas";
import { Segmento } from "@/ui/Segmento";
import { type Pais, SelectorPais } from "@/ui/SelectorPais";
import { Vidrio } from "@/ui/Vidrio";

type Modo = "entrar" | "registro";
const MODOS = [["entrar", t.acceso.entrar], ["registro", t.acceso.registrarse]] as const satisfies readonly [Modo, string][];
const PASOS = 3;

export default function Acceso() {
  const { estado, recargarPerfil } = useSesion();
  const margen = useSafeAreaInsets();
  const quieto = useReducedMotion();

  const [modo, setModo] = useState<Modo>("entrar");
  const [paso, setPaso] = useState(1);
  const [faltaCodigo, setFaltaCodigo] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [nueva, setNueva] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [malos, setMalos] = useState<string[]>([]);

  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [usuario, setUsuario] = useState("");
  const [fecha, setFecha] = useState<PartesFecha>({ dia: "", mes: "", anio: "" });
  const [pais, setPais] = useState<Pais | null>(null);
  const [terminos, setTerminos] = useState(false);
  const [correos, setCorreos] = useState(false);
  const [avisos, setAvisos] = useState(true);
  const [codigo, setCodigo] = useState("");

  // El panel sube cuando el logo ya está arriba.
  const sube = useSharedValue(quieto ? 1 : 0);
  useEffect(() => { if (!quieto) sube.value = withDelay(TIEMPOS_LOGO.aparece, withSpring(1, asentar)); }, [quieto, sube]);
  const estiloPanel = useAnimatedStyle(() => ({ opacity: Math.min(1, sube.value * 1.4), transform: [{ translateY: (1 - sube.value) * 40 }] }));

  if (estado === "listo") return <Redirect href="/" />;
  if (estado === "sin_perfil" && !ocupado) return <Redirect href="/completar" />;

  const falla = (clave: ClaveAviso, campos: string[] = []) => { setAviso({ clave, tono: "error" }); setMalos(campos); return false; };
  const limpia = () => { setAviso(null); setMalos([]); };
  const cambiarModo = (m: Modo) => { setModo(m); setPaso(1); setFaltaCodigo(false); setRecuperando(false); setCodigo(""); limpia(); };

  const cuentaValida = () => {
    if (!correoValido(correo)) return falla("correoInvalido", ["correo"]);
    if (!contrasenaValida(contrasena)) return falla("contrasenaCorta", ["contrasena"]);
    return true;
  };
  const datosValidos = () => {
    const nacimiento = validarNacimiento(fecha, hoyLocal());
    if ("error" in nacimiento) return falla(nacimiento.error, ["fecha"]);
    if (!pais) return falla("faltaPais", ["pais"]);
    if (!terminos) return falla("faltanTerminos", ["terminos"]);
    return true;
  };

  const alEntrar = async () => {
    if (!cuentaValida()) return;
    limpia(); setOcupado(true);
    const fallo = await entrar(correo, contrasena);
    setOcupado(false);
    if (fallo) falla(fallo);
  };

  const alSiguiente = () => {
    if (paso === 1) {
      if (!cuentaValida()) return;
      if (!usuarioValido(usuario)) return void falla("usuarioInvalido", ["usuario"]);
    }
    if (paso === 2 && !datosValidos()) return;
    limpia(); setPaso((p) => Math.min(PASOS, p + 1));
  };

  const terminarPerfil = async () => {
    const fallo = await crearPerfil({ usuario, pais: pais?.codigo ?? "", fechaNacimiento: componerFecha(fecha) ?? "", aceptaCorreos: correos, aceptaAvisos: avisos });
    if (fallo) { setOcupado(false); falla(fallo, fallo === "usuarioOcupado" ? ["usuario"] : []); if (fallo === "usuarioOcupado") setPaso(1); return; }
    await recargarPerfil();
    setOcupado(false);
  };

  const alRegistrarse = async () => {
    limpia(); setOcupado(true);
    const resultado = await registrar(correo, contrasena);
    if ("aviso" in resultado) { setOcupado(false); falla(resultado.aviso, resultado.aviso === "yaRegistrado" ? ["correo"] : []); if (resultado.aviso === "yaRegistrado") setPaso(1); return; }
    if (resultado.faltaCodigo) { setOcupado(false); setFaltaCodigo(true); setAviso({ clave: "codigoEnviado", tono: "info" }); return; }
    await terminarPerfil();
  };

  const alConfirmar = async () => {
    limpia(); setOcupado(true);
    const fallo = await confirmarCodigo(correo, codigo);
    if (fallo) { setOcupado(false); falla(fallo, ["codigo"]); return; }
    await terminarPerfil();
  };

  const alRecuperar = async () => {
    if (!correoValido(correo)) return void falla("escribeCorreo", ["correo"]);
    const fallo = await recuperar(correo);
    if (fallo) return void falla(fallo);
    setMalos([]); setCodigo(""); setNueva(""); setRecuperando(true); setAviso({ clave: "recuperacionEnviada", tono: "info" });
  };
  const alCambiar = async () => {
    if (!contrasenaValida(nueva)) return void falla("contrasenaCorta", ["nueva"]);
    limpia(); setOcupado(true);
    const fallo = await cambiarContrasena(correo, codigo, nueva);
    setOcupado(false);
    if (fallo) falla(fallo, fallo === "codigoInvalido" ? ["codigo"] : []);
  };
  const alProveedor = async (p: "google" | "apple") => { limpia(); const fallo = await entrarCon(p); if (fallo) falla(fallo); };

  const proveedores = (
    <>
      <View style={e.raya}><View style={e.linea} /><Text style={e.o}>{t.acceso.o}</Text><View style={e.linea} /></View>
      <View style={e.pares}>
        <View style={e.par}><Boton papel="claro" texto={t.acceso.google} icono={<IconoGoogle />} alPulsar={() => void alProveedor("google")} testID="google" /></View>
        <View style={e.par}><Boton papel="oscuro" texto={t.acceso.apple} icono={<IconoApple />} alPulsar={() => void alProveedor("apple")} testID="apple" /></View>
      </View>
    </>
  );
  const cuenta = (
    <>
      <Campo placeholder={t.acceso.correo} value={correo} error={malos.includes("correo")} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" testID="correo"
        onChangeText={(x) => { setCorreo(x); if (modo === "registro" && (usuario === "" || usuario === usuarioSugerido(correo))) setUsuario(usuarioSugerido(x)); }} />
      <Campo clave placeholder={t.acceso.contrasena} value={contrasena} error={malos.includes("contrasena")} onChangeText={setContrasena} testID="contrasena"
        autoComplete={modo === "entrar" ? "current-password" : "new-password"} textContentType={modo === "entrar" ? "password" : "newPassword"} />
    </>
  );

  let cuerpo;
  if (modo === "entrar" && recuperando) {
    cuerpo = (
      <>
        <Campo centrado placeholder={t.acceso.codigo} value={codigo} error={malos.includes("codigo")} keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" autoComplete="one-time-code" onChangeText={(x) => setCodigo(x.replace(/\D/g, ""))} testID="codigo" />
        <Campo clave placeholder={t.acceso.nuevaContrasena} value={nueva} error={malos.includes("nueva")} onChangeText={setNueva} autoComplete="new-password" textContentType="newPassword" testID="nueva" />
        <LineaAviso aviso={aviso} />
        <Boton texto={t.acceso.cambiar} alPulsar={() => void alCambiar()} ocupado={ocupado} deshabilitado={codigo.length !== 6} testID="cambiar" />
        <View style={e.centro}><Pressable onPress={() => { setRecuperando(false); limpia(); }} hitSlop={8} accessibilityRole="button" testID="volver"><Text style={e.enlace}>{t.acceso.volver}</Text></Pressable></View>
      </>
    );
  } else if (modo === "entrar") {
    cuerpo = (
      <>
        {cuenta}
        <View style={e.derecha}><Pressable onPress={() => void alRecuperar()} hitSlop={8} accessibilityRole="button" testID="recuperar"><Text style={e.enlace}>{t.acceso.recuperar}</Text></Pressable></View>
        <LineaAviso aviso={aviso} />
        <Boton texto={t.acceso.entrar} alPulsar={() => void alEntrar()} ocupado={ocupado} testID="entrar" />
        {proveedores}
      </>
    );
  } else if (faltaCodigo) {
    cuerpo = (
      <>
        <Campo centrado placeholder={t.acceso.codigo} value={codigo} error={malos.includes("codigo")} keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" autoComplete="one-time-code" onChangeText={(x) => setCodigo(x.replace(/\D/g, ""))} testID="codigo" />
        <LineaAviso aviso={aviso} />
        <Boton texto={t.acceso.confirmar} alPulsar={() => void alConfirmar()} ocupado={ocupado} deshabilitado={codigo.length !== 6} testID="confirmar" />
      </>
    );
  } else {
    cuerpo = (
      <>
        <View style={e.pasos} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: PASOS, now: paso }}>
          {paso > 1 && (
            <Pressable style={e.atras} onPress={() => { limpia(); setPaso((p) => p - 1); }} accessibilityRole="button" accessibilityLabel={t.acceso.atras} testID="atras">
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none"><Path d="M15 6l-6 6 6 6" stroke={color.tinta} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </Pressable>
          )}
          {Array.from({ length: PASOS }, (_, i) => <View key={i} style={[e.tramo, i < paso && e.tramoHecho]} />)}
        </View>
        <Animated.View key={paso} entering={quieto ? undefined : FadeInDown.springify().damping(14).stiffness(140)} style={e.cuerpo}>
          {paso === 1 && (<>{cuenta}<Campo placeholder={t.acceso.usuario} value={usuario} error={malos.includes("usuario")} onChangeText={setUsuario} autoComplete="username-new" maxLength={20} testID="usuario" /></>)}
          {paso === 2 && (
            <>
              <Text style={e.rotulo}>{t.acceso.fechaNacimiento}</Text>
              <FechaNacimiento valor={fecha} alCambiar={setFecha} error={malos.includes("fecha")} />
              <SelectorPais valor={pais} alCambiar={setPais} error={malos.includes("pais")} />
              <Casilla marcada={terminos} alCambiar={setTerminos} testID="terminos">
                {t.acceso.aceptoLos}<Text style={e.enlace}>{t.acceso.terminos}</Text>{t.acceso.yEl}<Text style={e.enlace}>{t.acceso.privacidad}</Text>
              </Casilla>
            </>
          )}
          {paso === 3 && (
            <>
              <Interruptor marcada={correos} alCambiar={setCorreos} testID="correos">{t.acceso.recibirCorreos}</Interruptor>
              <Interruptor marcada={avisos} alCambiar={setAvisos} testID="avisos">{t.acceso.recibirAvisos}</Interruptor>
            </>
          )}
        </Animated.View>
        <LineaAviso aviso={aviso} />
        {paso < PASOS
          ? <Boton texto={t.acceso.siguiente} alPulsar={alSiguiente} testID="siguiente" />
          : <Boton texto={t.acceso.registrarse} alPulsar={() => void alRegistrarse()} ocupado={ocupado} testID="registrarse" />}
        {paso === 1 && proveedores}
      </>
    );
  }

  return (
    <View style={e.pantalla}>
      <Luces />
      <Logo23 />
      <Animated.View style={[e.panel, estiloPanel]}>
        <Vidrio style={e.vidrio}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={e.llena}>
            <ScrollView contentContainerStyle={[e.contenido, { paddingBottom: 16 + margen.bottom }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Segmento opciones={MODOS} valor={modo} alCambiar={cambiarModo} />
              {cuerpo}
            </ScrollView>
          </KeyboardAvoidingView>
        </Vidrio>
      </Animated.View>
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: color.fondo },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, top: "33.3%", alignItems: "center" },
  vidrio: { flex: 1, width: "100%", maxWidth: 520, borderTopLeftRadius: radio.hoja, borderTopRightRadius: radio.hoja, borderBottomWidth: 0 },
  llena: { flex: 1 },
  contenido: { padding: 16, paddingTop: 14, gap: 12 },
  cuerpo: { gap: 12 },
  derecha: { alignItems: "flex-end" },
  centro: { alignItems: "center" },
  enlace: { fontFamily: fuente.textoFuerte, fontSize: 13, color: color.magentaTinta },
  rotulo: { fontFamily: fuente.textoFuerte, fontSize: 12, color: color.tinta2, marginBottom: -6 },
  raya: { flexDirection: "row", alignItems: "center", gap: 10 },
  linea: { flex: 1, height: 1, backgroundColor: "rgba(20,10,40,0.12)" },
  o: { fontFamily: fuente.texto, fontSize: 12, color: color.tinta3 },
  pares: { flexDirection: "row", gap: 8 },
  par: { flex: 1 },
  pasos: { flexDirection: "row", alignItems: "center", gap: 6 },
  tramo: { flex: 1, height: 5, borderRadius: 3, backgroundColor: "rgba(20,10,40,0.12)" },
  tramoHecho: { backgroundColor: color.magenta },
  atras: { width: 30, height: 30, borderRadius: 15, backgroundColor: color.velo, alignItems: "center", justifyContent: "center", marginRight: 4 },
});
