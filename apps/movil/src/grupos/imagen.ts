/**
 * La imagen de un grupo (031). Dos caminos:
 *   · Portada de la casa → `portada_grupo`, al instante.
 *   · Foto de la galería → se recorta al centro a 16:9, se achica a 960 × 540 en el
 *     teléfono (la original, con su ubicación y los datos de la cámara, no sale de él),
 *     se sube al almacén PRIVADO a la ruta que da `imagen_grupo_preparar` y la función
 *     `revisar-imagen` la pasa por el filtro. Nadie más la ve hasta que pasa.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { launchImageLibraryAsync } from "expo-image-picker";
import { supabase } from "@/datos";
import type { Portada } from "./portadas";

export const ANCHO = 960, ALTO = 540;

export type Cupo = { quedan: number; vetada_hasta: string | null };
export type Veredicto =
  | { estado: "aprobada"; url: string }
  | { estado: "rechazada"; vetada_hasta: string | null }
  | { estado: "fallo"; motivo: string };

/** Lo que se ve mientras se revisa: la foto ya achicada, guardada solo en este teléfono. */
export type EnRevision = { uri: string };

export function useCupoImagen(grupo: string, activa: boolean) {
  return useQuery({
    queryKey: ["grupo", grupo, "imagen-cupo"], enabled: activa,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("imagen_grupo_cupo", { p_grupo: grupo });
      if (error) throw error;
      return data as Cupo | null;
    },
  });
}

function refrescar(consultas: ReturnType<typeof useQueryClient>, grupo: string) {
  for (const k of [["grupo", grupo], ["grupos"]]) void consultas.invalidateQueries({ queryKey: k });
}

export function usePortada(grupo: string) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: async (portada: Portada | null) => {
      const { error } = await supabase.rpc("portada_grupo", { p_grupo: grupo, p_portada: portada });
      if (error) throw error;
    },
    onSuccess: () => refrescar(consultas, grupo),
  });
}

/** El recorte 16:9 más grande posible, centrado. */
export function recorteCentrado(ancho: number, alto: number) {
  const objetivo = ANCHO / ALTO;
  if (ancho / alto > objetivo) {
    const w = Math.round(alto * objetivo);
    return { originX: Math.round((ancho - w) / 2), originY: 0, width: w, height: alto };
  }
  const h = Math.round(ancho / objetivo);
  return { originX: 0, originY: Math.round((alto - h) / 2), width: ancho, height: h };
}

function bytesDe(b64: string) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Abre la galería. `null` si la persona cerró sin elegir. */
export async function elegirFoto(): Promise<{ uri: string; bytes: Uint8Array } | null> {
  const r = await launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 1, exif: false });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const lista = await manipulateAsync(a.uri, [{ crop: recorteCentrado(a.width, a.height) }, { resize: { width: ANCHO, height: ALTO } }], { compress: 0.8, format: SaveFormat.JPEG, base64: true });
  if (!lista.base64) throw new Error("sin_imagen");
  return { uri: lista.uri, bytes: bytesDe(lista.base64) };
}

/** Sube la foto ya preparada y espera el veredicto del filtro (2 a 5 segundos). */
export function useSubirFoto(grupo: string) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: async (foto: { bytes: Uint8Array }): Promise<Veredicto> => {
      const { data: prep, error: e1 } = await supabase.rpc("imagen_grupo_preparar", { p_grupo: grupo });
      if (e1) throw e1;
      const { id, ruta } = prep as { id: string; ruta: string };
      const { error: e2 } = await supabase.storage.from("grupos-revision").upload(ruta, foto.bytes, { contentType: "image/jpeg", upsert: false });
      if (e2) throw e2;
      const { data, error: e3 } = await supabase.functions.invoke("revisar-imagen", { body: { id } });
      if (e3) throw e3;
      return data as Veredicto;
    },
    onSettled: () => { refrescar(consultas, grupo); void consultas.invalidateQueries({ queryKey: ["grupo", grupo, "imagen-cupo"] }); },
  });
}

/** El código de un error de la base: «tope_semanal:2026-12-09T…» → ["tope_semanal", fecha]. */
export function errorDeImagen(err: unknown): { codigo: string; fecha: string | null } {
  const m = (err as { message?: string })?.message ?? "";
  const [codigo, ...resto] = m.split(":");
  const fecha = resto.join(":").trim();
  return { codigo: (codigo ?? "").trim(), fecha: /^\d{4}-\d\d-\d\d/.test(fecha) ? fecha : null };
}
