"use client";
/**
 * «Historia para Instagram» (artefacto 72, D2: por OTA, sin compilar). Baja el PNG de la historia
 * y lo entrega a la hoja de compartir del teléfono como ARCHIVO (Web Share con `files`: Safari y
 * Chrome en el teléfono), que es lo que Instagram acepta. Donde no se puede, abre la imagen para
 * guardarla con una pulsación larga.
 */
import { useState } from "react";
import { rutaHistoria } from "../../../lib/simulador-historia";
import { SIMULADOR as T } from "../../../lib/simulador-textos";

export function CompartirHistoria({ codigo, clase = "sm-btn osc", texto = T.historia.boton, liga = "nfl", archivo: nombre = T.historia.archivo, titulo = T.historia.meta }: { codigo: string | null; clase?: string; texto?: string; liga?: "nfl" | "champions" | "liga-mx"; archivo?: string; titulo?: string }) {
  const [ocupado, setOcupado] = useState(false);
  const ruta = rutaHistoria(codigo, liga);
  const compartir = async () => {
    setOcupado(true);
    try {
      const r = await fetch(ruta);
      if (!r.ok) throw new Error(String(r.status));
      const archivo = new File([await r.blob()], nombre, { type: "image/png" });
      if (navigator.canShare?.({ files: [archivo] })) {
        try { await navigator.share({ files: [archivo], title: titulo }); } catch { /* cancelado */ }
        return;
      }
      window.open(ruta, "_blank", "noopener");
    } catch {
      window.open(ruta, "_blank", "noopener");
    } finally { setOcupado(false); }
  };
  return <button type="button" className={clase} onClick={() => void compartir()} disabled={ocupado}>{ocupado ? T.historia.preparando : texto}</button>;
}
