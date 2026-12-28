/**
 * Una partida de Último hilo mientras se juega: el motor de packages/reglas y lo que solo es
 * adorno (el polvo de los cortes y la onda de quien se queda fuera). Guarda la semilla y los
 * toques, que es lo único que el servidor necesita para volver a jugarla.
 */
import { avanzaHilo, creaHilo, HILO, tocaHilo, type EventoHilo, type PartidaHilo, type ToqueHilo } from "@jaffett23/reglas";
import type { Elenco } from "./elenco";

type Mota = { bola: number; x: number; y: number; vx: number; vy: number; t: number; dura: number };
export type BolaCuadro = { x: number; y: number; vivo: boolean; pocos: boolean; hilos: string; polvo: string };
/** Lo que se pinta en un cuadro. La arena mide 2000 × 2000 con el centro en 0,0. */
export type Cuadro = {
  bolas: BolaCuadro[]; recarga: number; guia: string;
  onda: { bola: number; x: number; y: number; t: number } | null;
  toque: { x: number; y: number; t: number; vale: boolean } | null;
};
const DURA_ONDA = 0.9, DURA_TOQUE = 0.4;
const mil = (v: number) => Math.round(v * 1000);

export class Partida {
  semilla: number;
  readonly toques: ToqueHilo[] = [];
  e: PartidaHilo;
  /** Cuántas veces más rápido corre: cuando ya perdiste, el final se apura. */
  ritmo = 1;
  guia = "";
  private motas: Mota[] = [];
  private onda: Cuadro["onda"] = null;
  private toque: Cuadro["toque"] = null;
  private sobra = 0;
  private readonly elenco: Elenco;

  constructor(elenco: Elenco, semilla = Math.floor(Math.random() * 4294967296)) {
    this.elenco = elenco; this.semilla = semilla; this.e = creaHilo(semilla, elenco.quien);
  }

  /** Cambia la semilla antes de empezar: las pelotas y sus hilos no se mueven, solo su rumbo. */
  siembra(semilla: number) {
    if (this.e.paso > 0 || this.toques.length) return;
    this.semilla = semilla; this.e = creaHilo(semilla, this.elenco.quien);
  }

  /** Avanza el tiempo. `sigue` en falso solo mueve los adornos; `alto` detiene la partida en ese paso. */
  avanza(dt: number, sigue: boolean, alto?: () => boolean): EventoHilo[] {
    for (const m of this.motas) { m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; }
    this.motas = this.motas.filter((m) => m.t < m.dura);
    if (this.onda && (this.onda.t += dt / DURA_ONDA) >= 1) this.onda = null;
    if (this.toque && (this.toque.t += dt / DURA_TOQUE) >= 1) this.toque = null;
    const pasa: EventoHilo[] = [];
    if (!sigue) { this.sobra = 0; return pasa; }
    this.sobra += dt * this.ritmo;
    while (this.sobra >= HILO.dt && !this.e.fin) {
      this.sobra -= HILO.dt;
      if (alto?.()) { this.sobra = 0; break; }
      for (const v of avanzaHilo(this.e)) {
        if (v.tipo === "corte") this.polvo(v.bola, v.x, v.y, 4, 0.3, 0.5);
        if (v.tipo === "fuera") { this.onda = { bola: v.bola, x: mil(v.x), y: mil(v.y), t: 0 }; this.polvo(v.bola, v.x, v.y, 36, 0.7, 0.8); }
        pasa.push(v);
      }
    }
    return pasa;
  }

  /** Tu toque, en milésimas. Se guarda solo si valió. */
  toca(x: number, y: number): boolean {
    const v: ToqueHilo = { paso: this.e.paso, x: Math.max(-1000, Math.min(1000, Math.round(x))), y: Math.max(-1000, Math.min(1000, Math.round(y))) };
    const vale = tocaHilo(this.e, this.elenco.modo, 0, v);
    if (vale) this.toques.push(v);
    this.toque = { x: v.x, y: v.y, t: 0, vale };
    return vale;
  }

  cuadro(): Cuadro {
    const polvo = this.e.bolas.map(() => "");
    for (const m of this.motas) {
      const l = Math.round(17 * (1 - m.t / m.dura)) + 2;
      polvo[m.bola] += `M${mil(m.x)} ${mil(m.y)}h${l}v${l}h${-l}z`;
    }
    const b0 = this.e.bolas[0]!;
    return {
      bolas: this.e.bolas.map((b, i) => {
        const x = mil(b.x), y = mil(b.y);
        let hilos = "";
        if (b.vivo) for (const h of b.hilos) hilos += `M${x} ${y}L${mil(h.x)} ${mil(h.y)}`;
        // Un trazo vacío no se borra en todas las plataformas: queda un punto fuera de la vista.
        return { x, y, vivo: b.vivo, pocos: b.hilos.length < 6, hilos: hilos || NADA, polvo: polvo[i] || NADA };
      }),
      recarga: this.elenco.modo === "mueve" ? Math.max(0, Math.min(1, 1 - (b0.listo - this.e.paso) / HILO.recarga)) : 1,
      guia: this.guia || NADA,
      onda: this.onda && { ...this.onda }, toque: this.toque && { ...this.toque },
    };
  }

  private polvo(bola: number, x: number, y: number, cuantas: number, fuerza: number, dura: number) {
    for (let k = 0; k < cuantas && this.motas.length < 240; k++) {
      const a = Math.random() * 2 * Math.PI, v = 0.08 + Math.random() * fuerza;
      this.motas.push({ bola, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, dura: 0.4 + Math.random() * dura });
    }
  }
}
const NADA = "M3000 3000z";
