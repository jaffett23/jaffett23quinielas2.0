/**
 * Cómo se reconoce a un equipo en el sitio sin su escudo: jersey en el futbol, casco en la NFL,
 * con sus dos colores y su patrón. Los mismos trazos que apps/movil/src/ui/Prenda.tsx (concepto
 * Prenda, Etapa 3). `useId` da un recorte único por jersey, también al pintar en el servidor.
 */
import { useId } from "react";
import { Casco } from "../simulador/nfl/Casco";

const JERSEY = "M11 4L3.5 8l2.7 6.3 3.3-1.3V28h13V13l3.3 1.3L28.5 8 21 4c-.9 2.1-2.7 3.1-5 3.1S11.9 6.1 11 4z";
const MANGAS = "M3.5 8l2.7 6.3 3.3-1.3V8.2L11 4zM28.5 8l-2.7 6.3-3.3-1.3V8.2L21 4z";

function Patron({ tipo, c2 }: { tipo: string | null | undefined; c2: string }) {
  switch (tipo) {
    case "rayas": return <path d="M9.5 0v32M16 0v32M22.5 0v32" stroke={c2} strokeWidth={3.4} />;
    case "aros": return <path d="M0 12h32M0 18.5h32M0 25h32" stroke={c2} strokeWidth={3.2} />;
    case "banda": return <path d="M3 30L29 4" stroke={c2} strokeWidth={6.5} />;
    case "mitades": return <rect x={16} width={16} height={32} fill={c2} />;
    case "chevron": return <path d="M3 7.5l13 12 13-12" stroke={c2} strokeWidth={5} fill="none" />;
    default: return <path d={MANGAS} fill={c2} />;
  }
}

export type ConPrenda = { c1: string | null; c2: string | null; patron?: string | null };

export function Prenda({ e, deporte = "futbol", tamano = 26 }: { e: ConPrenda; deporte?: string; tamano?: number }) {
  const id = useId();
  if (deporte === "americano") return <Casco e={e} tamano={tamano} />;
  const uno = e.c1 ?? "#B9B3C2", dos = e.c2 ?? "#FFFFFF";
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 32 32" aria-hidden="true" style={{ flex: "none" }}>
      <defs><clipPath id={id}><path d={JERSEY} /></clipPath></defs>
      <g clipPath={`url(#${id})`}><rect width={32} height={32} fill={uno} /><Patron tipo={e.patron} c2={dos} /></g>
      <path d={JERSEY} fill="none" stroke="rgba(10,0,20,0.22)" strokeWidth={1} />
    </svg>
  );
}
