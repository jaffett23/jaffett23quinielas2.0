/**
 * El casco de un equipo (concepto Prenda, Etapa 3): sus dos colores, nunca su logotipo. Los mismos
 * trazos que apps/movil/src/ui/Prenda.tsx. Sirve a la página y a la imagen (Satori dibuja SVG).
 */
const CASCO = "M4.2 19.6L3.4 15.2C3.1 12.2 4.6 9 7.8 7.1 10 5.8 12.6 5.4 15.2 5.6c4 .3 6.9 2.4 8.4 5.8.3.6-.1 1.3-.8 1.4l-3.4.5c-.7.1-1.2.7-1.2 1.4L18 17.5c0 .7.5 1.3 1.2 1.5l3.2.8c.7.2 1.1.8.9 1.5l-.9 3.1c-.4 1.2-1.5 1.9-2.8 1.9h-5c-1.4 0-2.6-.7-3.3-1.9L9.8 21.9c-.4-.7-1.1-1.1-1.9-1.1l-2.5-.1c-.7 0-1.1-.5-1.2-1.1z";
const RAYA = "M4.2 19.6L3.4 15.2C3.1 12.2 4.6 9 7.8 7.1 10 5.8 12.6 5.4 15.2 5.6c4 .3 6.9 2.4 8.4 5.8.3.6-.1 1.3-.8 1.4l-1.8.3c-1.2-3.2-3.4-4.8-6.1-5-3.7-.2-7.1 1.5-8.5 4.9-.6 1.5-.6 3-.3 4.7l.6 3h-1.3c-.7 0-1.1-.5-1.2-1.1z";
const MASCARA = "M18.8 15.3h8c.9 0 1.4.7 1.2 1.6l-1.2 6.4c-.2.7-.8 1.2-1.6 1.2h-4.6M21.4 19.9h6";

export type ConColores = { c1: string | null; c2: string | null };

export function Casco({ e, tamano = 24, volteado = false }: { e: ConColores | undefined; tamano?: number; volteado?: boolean }) {
  const c1 = e?.c1 ?? "#B9B3C2", c2 = e?.c2 ?? "#FFFFFF";
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 32 32" aria-hidden="true" style={volteado ? { transform: "scaleX(-1)", flex: "none" } : { flex: "none" }}>
      <path d={CASCO} fill={c1} />
      <path d={RAYA} fill={c2} />
      <circle cx="14.2" cy="20.2" r="1.35" fill={c2} />
      <path d={CASCO} fill="none" stroke="#000" strokeOpacity="0.2" />
      <path d={MASCARA} fill="none" stroke="#6B6B76" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const luz = (hex: string | null | undefined) => {
  const n = parseInt((hex ?? "#B9B3C2").slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
/** El color del ganador: el primario, salvo que sea casi blanco; y la tinta que se lee encima. */
export function pintura(e: ConColores | undefined): { fondo: string; tinta: string } {
  const fondo = (luz(e?.c1) > 0.92 ? e?.c2 : e?.c1) ?? "#8E8B99";
  return { fondo, tinta: luz(fondo) > 0.6 ? "#0C0B12" : "#FFFFFF" };
}
