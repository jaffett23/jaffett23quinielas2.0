/**
 * El marcador que se está escribiendo en un partido abierto. Guarda solo cuando
 * los dos lados tienen número y difieren de lo guardado. Tras el primer dígito
 * del local el foco pasa al visitante (dos dígitos en la NFL): para un 10 o más
 * en el futbol se vuelve a la casilla y se escribe el segundo.
 */
import { useEffect, useRef, useState } from "react";
import type { RefCampo } from "@/ui/Campo";
import type { Partido } from "./datos";

const texto = (n: number | null) => (n == null ? "" : String(n));

export function useMarcador(p: Partido, max: number, guardar: (v: { partido: number; local: number; visitante: number }) => void) {
  const [local, setLocal] = useState(texto(p.mi_local));
  const [visitante, setVisitante] = useState(texto(p.mi_visitante));
  const campoVisitante = useRef<RefCampo>(null);
  const digitos = String(max).length;
  const salto = max > 20 ? 2 : 1;

  // Lo que llega de la base manda cuando cambia (otra pestaña, un deshacer).
  useEffect(() => { setLocal(texto(p.mi_local)); setVisitante(texto(p.mi_visitante)); }, [p.mi_local, p.mi_visitante]);

  const intentar = (l: string, v: string) => {
    if (l === "" || v === "") return;
    const a = Number(l), b = Number(v);
    if (a > max || b > max || (a === p.mi_local && b === p.mi_visitante)) return;
    guardar({ partido: p.partido_id, local: a, visitante: b });
  };
  return {
    local, visitante, digitos, campoVisitante,
    cambiarLocal: (v: string) => { setLocal(v); intentar(v, visitante); if (v.length >= salto && visitante === "") campoVisitante.current?.focus(); },
    cambiarVisitante: (v: string) => { setVisitante(v); intentar(local, v); },
  };
}
