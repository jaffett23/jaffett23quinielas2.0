/**
 * Compartir el escenario (D6 + imagen elegida el 14 de diciembre de 2026): dos
 * opciones, «La llave» (campeón al centro) y «Mi equipo» (pieza C). Se comparte
 * el ENLACE de jaffett23.com: la web abre el escenario sin cuenta y su imagen de
 * vista previa (opengraph) es la que se eligió. Adjuntar el PNG mismo necesita
 * expo-sharing, que entra con la próxima compilación.
 */
import { Platform, Share } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { t } from "@/textos";

export const SITIO = "https://jaffett23.com";
export type Imagen = "llave" | "equipo";

export function enlaceSimulador(codigo: string, imagen: Imagen = "llave", equipo?: string | null): string {
  const q = new URLSearchParams({ e: codigo });
  if (imagen === "equipo" && equipo) { q.set("v", "equipo"); q.set("t", equipo); }
  return `${SITIO}/simulador/nfl?${q.toString()}`;
}

/** El enlace del simulador de la Champions: la web abre el mismo escenario sin cuenta. */
export function enlaceChampions(codigo: string, liga: "champions" | "liga-mx" = "champions"): string {
  return codigo ? `${SITIO}/simulador/${liga}?${new URLSearchParams({ e: codigo }).toString()}` : `${SITIO}/simulador/${liga}`;
}

export async function compartirSimulador(url: string, mensaje: string): Promise<"compartido" | "copiado" | "nada"> {
  if (Platform.OS === "web") {
    const nav = globalThis.navigator as Navigator | undefined;
    if (nav?.share) { try { await nav.share({ title: t.simulador.mensaje, text: mensaje, url }); return "compartido"; } catch { return "nada"; } }
    try { await nav?.clipboard?.writeText(url); return "copiado"; } catch { return "nada"; }
  }
  const r = await Share.share(Platform.OS === "ios" ? { message: mensaje, url } : { message: `${mensaje}\n${url}`, title: t.simulador.mensaje });
  return r.action === Share.sharedAction ? "compartido" : "nada";
}

/**
 * La historia de Instagram (1080 × 1920, artefacto 72, D oscuro): la dibuja el sitio y su página
 * la entrega a la hoja de compartir como archivo, que es lo que Instagram acepta. Sin compilar.
 */
export function enlaceHistoria(codigo: string, liga: "nfl" | "champions" | "liga-mx" = "nfl"): string {
  const q = codigo ? `?${new URLSearchParams({ e: codigo }).toString()}` : "";
  return `${SITIO}/simulador/${liga}/historia${q}`;
}

export async function abrirHistoria(codigo: string, liga: "nfl" | "champions" | "liga-mx" = "nfl"): Promise<void> {
  const url = enlaceHistoria(codigo, liga);
  if (Platform.OS === "web") { globalThis.open?.(url, "_blank", "noopener"); return; }
  await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET, controlsColor: "#EF3093" });
}
