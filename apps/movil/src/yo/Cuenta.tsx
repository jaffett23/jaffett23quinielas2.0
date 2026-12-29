/**
 * Yo · la cuenta: cambiar el usuario (una vez cada 30 días), llevarme mis datos
 * y borrar la cuenta con 14 días de gracia. El país no se cambia desde la app.
 * Todas las reglas las pone Postgres; aquí se traduce lo que contesta.
 */
import { pierdeAlBorrar } from "@jaffett23/reglas";
import { useState } from "react";
import { Platform, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { useMonedero } from "@/coin/datos";
import { textoDia } from "@/liga/fechas";
import { useSesion } from "@/sesion/Sesion";
import { Bloqueados, MisReportes } from "@/persona/EnCuenta";
import { color, fuente, radio } from "@/tema";
import { t } from "@/textos";
import { Boton } from "@/ui/Boton";
import { useFuncion } from "@/ui/funciones";
import { Vidrio } from "@/ui/Vidrio";
import { codigoDe, pedirMisDatos, useCambiarUsuario, useCancelarBorrado, useSolicitarBorrado, type Yo } from "./datos";

/** En la web, un archivo que se descarga; en el teléfono, la hoja de compartir. */
async function entregar(datos: unknown) {
  const texto = JSON.stringify(datos, null, 2);
  if (Platform.OS === "web") {
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
    enlace.download = "jaffett23-mis-datos.json";
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  } else await Share.share({ title: t.yo.datosTitulo, message: texto });
}

export function AvisoBorrado({ y }: { y: Yo }) {
  const cancelar = useCancelarBorrado();
  if (!y.cuenta?.borrado_el) return null;
  return (
    <View style={e.aviso} accessibilityRole="alert" testID="yo-borrado">
      <Text style={e.avisoTexto}>{t.yo.seBorraEl} {textoDia(y.cuenta.borrado_el)}.</Text>
      <Boton papel="oscuro" texto={t.yo.cancelarBorrado} ocupado={cancelar.isPending} alPulsar={() => cancelar.mutate()} testID="cancelar-borrado" />
    </View>
  );
}

/** La cuenta está suspendida: se puede mirar, pero no llenar ni crear. Lo impide Postgres; aquí se avisa. */
export function AvisoSuspension({ y }: { y: Yo | null | undefined }) {
  const h = y?.cuenta?.suspendida_hasta;
  if (!h) return null;
  const indefinida = h.startsWith("infinity") || new Date(h).getFullYear() > 2100;
  return (
    <View style={e.aviso} accessibilityRole="alert" testID="aviso-suspension">
      <Text style={e.avisoTexto}>{indefinida ? t.yo.suspendidaIndefinida : `${t.yo.suspendidaHasta} ${textoDia(h)}.`} {t.yo.suspendidaNota}</Text>
    </View>
  );
}

export function Cuenta({ y, alSalir }: { y: Yo; alSalir: () => void }) {
  const { recargarPerfil } = useSesion();
  const cambiar = useCambiarUsuario();
  const borrar = useSolicitarBorrado();
  const [usuario, setUsuario] = useState(y.usuario);
  const [aviso, setAviso] = useState<string | null>(null);
  const [descarga, setDescarga] = useState<"quieta" | "en_curso" | "lista">("quieta");
  const [confirma, setConfirma] = useState(false);
  // Los términos de Coin lo prometen: antes de borrar, la app dice cuánta se pierde.
  const pierde = pierdeAlBorrar(useMonedero(useFuncion("coin").activa).data);
  const bloqueado = y.cuenta?.usuario_desde != null && new Date(y.cuenta.usuario_desde).getTime() > Date.now();
  const errores: Record<string, string> = { usuario_ocupado: t.yo.errUsuarioOcupado, usuario_reservado: t.yo.errUsuarioReservado, usuario_invalido: t.yo.errUsuarioInvalido, muy_pronto: t.yo.errMuyPronto };
  const descargar = async () => {
    setDescarga("en_curso");
    try { await entregar(await pedirMisDatos()); setDescarga("lista"); } catch { setDescarga("quieta"); setAviso(t.aviso.algoFallo); }
  };
  return (
    <View style={e.grupo} testID="yo-cuenta">
      <Vidrio style={e.caja}>
        <Text style={e.etiqueta}>{t.yo.cambiarUsuario}</Text>
        <View style={e.renglon}>
          <TextInput value={usuario} onChangeText={(v) => { setUsuario(v.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20)); setAviso(null); }} editable={!bloqueado} maxLength={20} autoCapitalize="none" autoCorrect={false}
            style={[e.campo, bloqueado && e.campoFijo]} accessibilityLabel={t.yo.cambiarUsuario} accessibilityHint={t.yo.usuarioAyuda} testID="cuenta-usuario" />
          <View style={{ width: 110 }}>
            <Boton papel="oscuro" texto={t.yo.guardar} ocupado={cambiar.isPending} deshabilitado={bloqueado || usuario.length < 3 || usuario === y.usuario} testID="cuenta-guardar"
              alPulsar={() => cambiar.mutate(usuario, {
                onSuccess: () => void recargarPerfil(),
                onError: (err) => setAviso(Object.entries(errores).find(([k]) => codigoDe(err).includes(k))?.[1] ?? t.aviso.algoFallo),
              })} />
          </View>
        </View>
        <Text style={e.tenue}>{bloqueado ? `${t.yo.usuarioHasta} ${textoDia(y.cuenta!.usuario_desde!)}.` : t.yo.usuarioCada}</Text>
        <Text style={e.tenue}>{t.yo.paisFijo}</Text>
      </Vidrio>
      {aviso ? <Text style={e.error} accessibilityLiveRegion="polite" testID="cuenta-aviso">{aviso}</Text> : null}
      <Bloqueados />
      <MisReportes />
      <Boton papel="claro" texto={descarga === "en_curso" ? t.yo.descargando : descarga === "lista" ? t.yo.datosCopiados : t.yo.descargar} ocupado={descarga === "en_curso"} alPulsar={() => void descargar()} testID="cuenta-descargar" />
      <Boton papel="claro" texto={t.acceso.salir} alPulsar={alSalir} testID="salir" />
      {y.cuenta?.borrado_el ? null : confirma ? (
        <View style={e.aviso}>
          <Text style={e.avisoTexto}>{t.yo.borrarSeguro}</Text>
          {pierde ? <Text style={e.avisoTexto} testID="borrar-coin">{pierde.coin > 0 ? t.yo.borrarCoin.replace("{n}", String(pierde.coin)) : t.yo.borrarCompras}</Text> : null}
          <View style={e.renglon}>
            <View style={{ flex: 1 }}><Boton papel="claro" texto={t.yo.cancelar} alPulsar={() => setConfirma(false)} /></View>
            <View style={{ flex: 1 }}><Boton papel="oscuro" texto={t.yo.borrarConfirmar} ocupado={borrar.isPending} alPulsar={() => borrar.mutate(undefined, { onSuccess: () => setConfirma(false) })} testID="borrar-confirmar" /></View>
          </View>
        </View>
      ) : <Boton papel="texto" texto={t.yo.borrar} alPulsar={() => setConfirma(true)} testID="cuenta-borrar" />}
    </View>
  );
}

const e = StyleSheet.create({
  grupo: { gap: 10 },
  caja: { padding: 14, borderRadius: 20, gap: 8 },
  etiqueta: { fontFamily: fuente.textoNegro, fontSize: 10.5, letterSpacing: 0.8, textTransform: "uppercase", color: color.tinta3 },
  renglon: { flexDirection: "row", alignItems: "center", gap: 8 },
  campo: { flex: 1, height: 48, borderRadius: radio.campo, borderWidth: 1, borderColor: color.linea, backgroundColor: "#fff", paddingHorizontal: 14, fontFamily: fuente.textoMedio, fontSize: 16, color: color.tinta },
  campoFijo: { backgroundColor: color.velo, color: color.tinta2 },
  tenue: { fontFamily: fuente.texto, fontSize: 11.5, lineHeight: 16, color: color.tinta2 },
  error: { fontFamily: fuente.textoFuerte, fontSize: 12.5, color: color.rojoTinta, paddingHorizontal: 6 },
  aviso: { padding: 14, borderRadius: 18, backgroundColor: "#FDE7E8", gap: 10 },
  avisoTexto: { fontFamily: fuente.textoFuerte, fontSize: 13, lineHeight: 18, color: color.rojoTinta },
});
