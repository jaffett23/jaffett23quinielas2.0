"use client";
/** «Copiar todos»: los correos separados por coma, como los pide la lista de verificadores de Play. */
import { useState } from "react";

export function CopiarCorreos({ correos }: { correos: string[] }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(correos.join(", ")); setCopiado(true); setTimeout(() => setCopiado(false), 1800); } catch { /* sin portapapeles: están a la vista */ }
  };
  return <button type="button" className="boton" onClick={copiar} aria-live="polite">{copiado ? "Copiados" : `Copiar todos (${correos.length})`}</button>;
}
