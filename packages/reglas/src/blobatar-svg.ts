/**
 * El Blobatar entero como texto SVG, quieto. Puro. Lo usa el panel (Cuentas, la vista
 * previa de la Tienda) y cualquier lugar sin react-native-svg. El dibujo es el mismo de
 * apps/movil/src/ui/Blobatar.tsx (cuerpo, brillo, mejillas, boca y ojos) con los
 * accesorios de accesorios.ts; si cambia uno, cambia el otro.
 */
import { CAJA_CHICA, CAJA_ENTERA, capasDeAccesorios, type Extras } from "./accesorios.ts";
import { adn, mezclar, silueta, TINTA_BLOB as T, type Adn } from "./blobatar.ts";

/** La semilla que usa la app cuando la persona no tiene Blobatar guardado: FNV-1a de su usuario. */
export function semillaDeUsuario(usuario: string): number {
  let h = 2166136261;
  for (let i = 0; i < usuario.length; i++) h = Math.imul(h ^ usuario.charCodeAt(i), 16777619);
  return h >>> 0;
}

function ojos(d: Adn, y: number): string {
  switch (d.ojos) {
    case 0: return `<circle cx="49" cy="${y}" r="4.2" fill="${T}"/><circle cx="71" cy="${y}" r="4.2" fill="${T}"/>`;
    case 1: return `<ellipse cx="49" cy="${y}" rx="4" ry="6" fill="${T}"/><ellipse cx="71" cy="${y}" rx="4" ry="6" fill="${T}"/><circle cx="50.3" cy="${y - 2.2}" r="1.5" fill="#fff"/><circle cx="72.3" cy="${y - 2.2}" r="1.5" fill="#fff"/>`;
    case 2: return `<path d="M44 ${y + 1}q5-7 10 0M66 ${y + 1}q5-7 10 0" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`;
    default: return `<circle cx="49" cy="${y}" r="6" fill="${T}"/><circle cx="71" cy="${y}" r="6" fill="${T}"/><circle cx="51" cy="${y - 2}" r="2.2" fill="#fff"/><circle cx="73" cy="${y - 2}" r="2.2" fill="#fff"/>`;
  }
}
function boca(d: Adn, y: number): string {
  switch (d.boca) {
    case 0: return `<path d="M53 ${y}q7 7 14 0" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`;
    case 1: return `<path d="M53 ${y}h14a7 7 0 0 1-14 0z" fill="${T}"/><path d="M57 ${y + 4.5}a3.5 3 0 0 1 6 0z" fill="#FF7AB6"/>`;
    case 2: return `<path d="M55 ${y + 2}h10" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`;
    default: return `<ellipse cx="60" cy="${y + 2.5}" rx="4" ry="5" fill="${T}"/>`;
  }
}
const interior = (s: string) => s.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");

/**
 * `id` distingue los degradados cuando hay varios Blobatares en la misma página (en el
 * HTML los ids son de todo el documento).
 */
export function blobatarSvg(semilla: number, puestos: readonly string[], o: { chico?: boolean; extras?: Extras; id?: string; titulo?: string } = {}): string {
  const d = adn(Math.abs(semilla)), f = silueta(d), chico = !!o.chico;
  const id = o.id ?? `b${Math.abs(semilla).toString(36)}`;
  const c = capasDeAccesorios(f, puestos, chico, o.extras);
  const propio = (s: string) => s.replace(/id="(aro|aura)"/g, `id="$1-${id}"`).replace(/url\(#(aro|aura)\)/g, `url(#$1-${id})`);
  const cuerpo = `<defs><radialGradient id="g-${id}" cx="35%" cy="28%" r="90%"><stop offset="0" stop-color="${mezclar(d.color, "#ffffff", 45)}"/><stop offset=".55" stop-color="${d.color}"/><stop offset="1" stop-color="${mezclar(d.color, T, 80)}"/></radialGradient></defs>`
    + (chico ? "" : `<ellipse cx="60" cy="106" rx="27" ry="4" fill="${T}" opacity=".1"/><path d="M50 ${f.fondo - 2}v5c0 5-4 6-9 6" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/><path d="M70 ${f.fondo - 2}v5c0 5 4 6 9 6" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/><path d="M${f.izq + 3} 70c-9 0-12 4-12 9" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/><path d="M${f.der - 3} 70c9 0 12 4 12 9" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`)
    + `<path d="${f.ruta}" fill="url(#g-${id})" stroke="${T}" stroke-width="${chico ? 4 : 3}" stroke-linejoin="round"/>`
    + `<path d="M${f.izq + 11} ${f.tope + 20}q3-11 15-13" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>`
    + (d.mejillas ? `<ellipse cx="40" cy="71" rx="5" ry="3" fill="#FF5D8F" opacity=".35"/><ellipse cx="80" cy="71" rx="5" ry="3" fill="#FF5D8F" opacity=".35"/>` : "")
    + boca(d, 72) + ojos(d, 61);
  const titulo = o.titulo ? `<title>${o.titulo.replace(/[<&>]/g, "")}</title>` : "";
  return `<svg viewBox="${chico ? CAJA_CHICA : CAJA_ENTERA}" xmlns="http://www.w3.org/2000/svg"${o.titulo ? ' role="img"' : ' aria-hidden="true"'}>${titulo}${propio(interior(c.detras))}${cuerpo}${propio(interior(c.delante))}</svg>`;
}

/** El Blobatar de referencia: el más cercano a la mediana de las siluetas (tope 29, manos 26 y 94). */
export const SEMILLA_REFERENCIA = 8236;

/**
 * La plantilla para dibujar una pieza: un lienzo de 120×120 con el Blobatar de referencia
 * en la capa «referencia», que el saneador tira al subirla. Se dibuja encima y se sube igual.
 */
export function plantillaSvg(): string {
  const guia = blobatarSvg(SEMILLA_REFERENCIA, [], { id: "ref" }).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="480" height="480">`
    + `<g id="referencia" opacity=".35">${guia}<path d="M0 29H120M26 0V120M94 0V120" stroke="#EF3093" stroke-width=".4" stroke-dasharray="2 2" fill="none"/></g>`
    + `<g id="pieza"></g></svg>`;
}
