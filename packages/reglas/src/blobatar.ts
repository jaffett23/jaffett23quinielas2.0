/**
 * El ADN de un Blobatar: de un número por persona salen su color, su silueta,
 * sus ojos y su boca. Puro: el mismo número da siempre la misma cara. Es el
 * dibujo validado en la etapa 3 (docs/etapa-3/06-blobatar.html).
 */
export const COLORES = ["#FF7AB6", "#7C5CFF", "#5CB0FF", "#2ED3B7", "#9BE15D", "#FFC53D", "#FF8A4C", "#FF5D5D", "#B78CFF", "#41D1FF"];
export const TINTA_BLOB = "#1B1030";

const azar = (semilla: number) => () => {
  let t = (semilla += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** `ritmo` y `parpadeo` son segundos: cada Blobatar tiembla y parpadea a su paso. */
export type Adn = { color: string; ojos: number; boca: number; radios: number[]; mejillas: boolean; ritmo: number; parpadeo: number };

export function adn(semilla: number): Adn {
  const r = azar(semilla);
  const color = COLORES[Math.floor(r() * COLORES.length)]!, ojos = Math.floor(r() * 4), boca = Math.floor(r() * 4);
  const radios = Array.from({ length: 8 }, () => 0.86 + r() * 0.28);
  // Los sorteos que siguen (ancho, alto, redondez, orejas, gotas) no se dibujan, pero se
  // consumen en el mismo orden que en el diseño para que las mejillas salgan donde salían.
  r(); r(); r(); r(); r(); r(); r(); r();
  const mejillas = r() > 0.5;
  return { color, ojos, boca, radios, mejillas, ritmo: 2.2 + r() * 1.2, parpadeo: 3.4 + r() * 2.4 };
}

/** Mezcla dos colores #rrggbb: `p` por ciento del primero. Lo que en CSS hace color-mix en sRGB. */
export function mezclar(a: string, b: string, p: number): string {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const canal = (i: number) => Math.round((n(a, i) * p + n(b, i) * (100 - p)) / 100).toString(16).padStart(2, "0");
  return `#${canal(0)}${canal(1)}${canal(2)}`;
}

/** La silueta: ocho puntos alrededor del centro unidos con curvas suaves. */
export type Silueta = { ruta: string; tope: number; fondo: number; izq: number; der: number };
export function silueta(d: Adn): Silueta {
  const pts = d.radios.map((k, i) => {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = 33 * k * (Math.sin(a) > 0.3 ? 0.92 : 1);
    return [60 + Math.cos(a) * r * 1.04, 62 + Math.sin(a) * r] as const;
  });
  let ruta = "";
  for (let i = 0; i < 8; i++) {
    const p0 = pts[(i + 7) % 8]!, p1 = pts[i]!, p2 = pts[(i + 1) % 8]!, p3 = pts[(i + 2) % 8]!;
    if (i === 0) ruta += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
    ruta += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const ys = pts.map((q) => q[1]), xs = pts.map((q) => q[0]);
  return { ruta: `${ruta}Z`, tope: Math.min(...ys), fondo: Math.max(...ys), izq: Math.min(...xs), der: Math.max(...xs) };
}
