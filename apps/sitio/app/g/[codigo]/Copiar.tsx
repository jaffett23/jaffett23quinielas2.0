"use client";
/** Copiar el código del talón: si el enlace no abre la app, se teclea en Grupos › Código. */
import { useState } from "react";
import { GRUPO_ENLACE as T } from "../../../lib/grupo-enlace-textos";

export function Copiar({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(codigo); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch { /* sin portapapeles: el código está a la vista */ }
  };
  return (
    <button type="button" className="ge-copiar" onClick={copiar} aria-live="polite">{copiado ? T.copiado : T.copiar}</button>
  );
}
