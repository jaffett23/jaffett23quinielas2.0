/**
 * JAFFETT23 · Último hilo, el primer minijuego
 * ---------------------------------------------------------------------------
 * Bolas con los colores de un equipo o un país rebotan dentro de un círculo. Al
 * pasar por los hilos de otra, los cortan todos; al tocar la pared, ganan cinco.
 * Gana la última que conserve uno. Artefactos 92 y 93; decisiones.md §24, 26 dic 2026.
 *
 * La misma semilla y los mismos toques dan siempre la misma partida, en el
 * teléfono y en el servidor: así se comprueba una victoria sin creerle al
 * teléfono. Por eso aquí solo hay sumas, productos, divisiones y raíces, que son
 * exactas en todos los motores. Nada de Math.sin, Math.cos, Math.hypot ni «**»,
 * que cada motor puede redondear distinto.
 *
 * La arena es un círculo de radio 1. Cada paso son 1/120 de segundo.
 */

/**
 * Sube cada vez que cambie algo que mueva una partida (una medida, un orden, el azar): una app sin
 * actualizar manda su número y el servidor sabe que no puede repetir su partida para pagarla.
 */
export const MOTOR_HILO = 1;

export type ModoHilo = "mira" | "mueve" | "tiros";
/** «solo» rebota sin que nadie la toque. */
export type QuienHilo = "solo" | "tu" | "pronos";
export type PuntoHilo = { x: number; y: number };
export type BolaHilo = PuntoHilo & {
  quien: QuienHilo; vivo: boolean; vx: number; vy: number; vel: number;
  /** Paso desde el que puede volver a impulsarse. */ listo: number;
  /** Paso en el que Pronos decide su siguiente impulso. */ piensa: number;
  hilos: PuntoHilo[];
};
export type EventoHilo =
  | { tipo: "pared"; bola: number; x: number; y: number }
  | { tipo: "choque"; x: number; y: number }
  | { tipo: "corte"; bola: number; por: number; x: number; y: number }
  | { tipo: "fuera"; bola: number; x: number; y: number }
  | { tipo: "fin"; bola: number };
export type PartidaHilo = {
  paso: number; azar: () => number; bolas: BolaHilo[]; fin: boolean;
  gana: number | null; /** Del primero al último, cuando termina. */ lugares: number[];
};
/** Un toque: el paso en que se dio y a dónde, en milésimas de la arena. */
export type ToqueHilo = { paso: number; x: number; y: number };

export const HILO = {
  dt: 1 / 120, radio: 0.082, velocidad: 1.15, impulso: 1.75,
  minBolas: 3, maxBolas: 8,
  /** Entre todas nunca pasan de 200 al arrancar: es lo que se dibuja en cada cuadro. */
  hilosPorBola: 50, hilosEnTotal: 200,
  recarga: 132,
  /** Lo que corta es la pelota como se ve, con su borde: todo hilo que toca se rompe. */
  alcance: 0.082 * 1.06,
  /** Cada rebote da cinco hilos abiertos en abanico, para que un solo paso no se los lleve todos. */
  nuevos: 5, abanico: 0.3, topeHilos: 60,
  /** Desde aquí la pared ya no da hilos, para que la partida acabe. */
  sinHiloNuevo: 30 * 120,
  tope: 90 * 120,
  /** Los tres momentos de «Tres tiros». */
  tiros: [0, 960, 1920] as readonly number[],
} as const;

const { dt: DT, radio: R, alcance: A, velocidad: VEL } = HILO;
const VUELTA = 6.283185307179586;

/** Mulberry32: enteros de 32 bits, idéntico en todos los motores. */
function azarDe(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const largo = (x: number, y: number) => Math.sqrt(x * x + y * y);

/** El punto del círculo en esa fracción de vuelta, con una serie propia en vez de Math.cos. */
export function enElAro(vueltas: number): PuntoHilo {
  let a = (vueltas - Math.floor(vueltas + 0.5)) * VUELTA; // entre −π y π
  a /= 8;
  const q = a * a;
  let s = a * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72))));
  let c = 1 - q / 2 * (1 - q / 12 * (1 - q / 30 * (1 - q / 56)));
  for (let k = 0; k < 3; k++) { const s2 = 2 * s * c; c = c * c - s * s; s = s2; }
  const d = largo(c, s);
  return { x: c / d, y: s / d };
}

export const hilosAlArrancar = (bolas: number) => Math.min(HILO.hilosPorBola, Math.floor(HILO.hilosEnTotal / bolas));

/** Quién mueve cada bola. En «mira» nadie toca nada: Pronos solo elige a otra. */
export function quienesHilo(modo: ModoHilo, bolas: number, tuya: number, dePronos: number | null): QuienHilo[] {
  if (!Number.isInteger(bolas) || bolas < HILO.minBolas || bolas > HILO.maxBolas) throw new RangeError("bolas");
  if (!Number.isInteger(tuya) || tuya < 0 || tuya >= bolas) throw new RangeError("tuya");
  if (dePronos !== null && (!Number.isInteger(dePronos) || dePronos < 0 || dePronos >= bolas || dePronos === tuya)) throw new RangeError("dePronos");
  return Array.from({ length: bolas }, (_, i) =>
    modo === "mira" ? "solo" : i === tuya ? "tu" : i === dePronos ? "pronos" : "solo");
}

export function creaHilo(semilla: number, quien: QuienHilo[]): PartidaHilo {
  const azar = azarDe(semilla), n = quien.length, hilos = hilosAlArrancar(n);
  const ancho = Math.min(0.8, 2.4 / n) / VUELTA;
  const bolas = quien.map((q, i): BolaHilo => {
    const v = i / n - 0.25, lugar = enElAro(v), rumbo = enElAro(azar());
    return {
      quien: q, vivo: true, x: lugar.x * 0.5, y: lugar.y * 0.5, vx: rumbo.x * VEL, vy: rumbo.y * VEL, vel: VEL,
      listo: 0, piensa: 40 + Math.floor(azar() * 80),
      hilos: Array.from({ length: hilos }, (_, k) => enElAro(v + ancho * ((2 * k) / (hilos - 1) - 1))),
    };
  });
  return { paso: 0, azar, bolas, fin: false, gana: null, lugares: [] };
}

/** Manda la bola hacia ese punto. Falso si está fuera o todavía recarga. */
export function impulsaHilo(e: PartidaHilo, bola: number, x: number, y: number): boolean {
  const b = e.bolas[bola];
  if (!b?.vivo || e.fin || e.paso < b.listo) return false;
  const dx = x - b.x, dy = y - b.y, d = largo(dx, dy);
  if (!(d >= 0.001)) return false; // también corta los NaN
  b.vel = VEL * HILO.impulso;
  b.vx = (dx / d) * b.vel; b.vy = (dy / d) * b.vel;
  b.listo = e.paso + HILO.recarga;
  return true;
}

/** A dónde apunta Pronos: a la mitad del abanico de quien tiene más hilos, y a veces falla. */
export function apuntaHilo(e: PartidaHilo, bola: number, error = 0.35): PuntoHilo | null {
  let r: BolaHilo | null = null;
  e.bolas.forEach((o, i) => { if (i !== bola && o.vivo && (!r || o.hilos.length > r.hilos.length)) r = o; });
  const rival = r as BolaHilo | null, h = rival?.hilos[rival.hilos.length >> 1];
  if (!rival || !h) return null;
  return error === 0
    ? { x: (rival.x + h.x) / 2, y: (rival.y + h.y) / 2 }
    : { x: (rival.x + h.x) / 2 + (e.azar() - 0.5) * error, y: (rival.y + h.y) / 2 + (e.azar() - 0.5) * error };
}

/** Un paso de 1/120 de segundo. Devuelve lo que pasó, para el sonido, la vibración y las chispas. */
export function avanzaHilo(e: PartidaHilo): EventoHilo[] {
  const pasa: EventoHilo[] = [];
  if (e.fin) return pasa;
  e.paso++;
  const vivas = e.bolas.map((_, i) => i).filter((i) => e.bolas[i]!.vivo);

  for (const i of vivas) {
    const b = e.bolas[i]!;
    if (b.quien === "pronos" && e.paso >= b.piensa) {
      const m = apuntaHilo(e, i);
      if (m) impulsaHilo(e, i, m.x, m.y);
      b.piensa = e.paso + HILO.recarga + 30 + Math.floor(e.azar() * 110);
    }
    const v = largo(b.vx, b.vy) || 1;
    b.vel += (VEL - b.vel) * 0.012;
    b.vx = (b.vx / v) * b.vel; b.vy = (b.vy / v) * b.vel;
    b.x += b.vx * DT; b.y += b.vy * DT;
    const d = largo(b.x, b.y);
    if (d <= 1 - R) continue;
    const nx = b.x / d, ny = b.y / d, p = b.vx * nx + b.vy * ny;
    b.x = nx * (1 - R); b.y = ny * (1 - R);
    if (p <= 0) continue;
    b.vx -= 2 * p * nx; b.vy -= 2 * p * ny;
    // Un rebote nunca es perfecto: sin esto, una bola sola repetiría el mismo camino.
    const g = (e.azar() - 0.5) * 0.5, gx = b.vx - b.vy * g, gy = b.vy + b.vx * g;
    b.vx = gx; b.vy = gy;
    if (e.paso < HILO.sinHiloNuevo) for (let k = 0; k < HILO.nuevos && b.hilos.length < HILO.topeHilos; k++) {
      const s = (k - (HILO.nuevos - 1) / 2) * HILO.abanico, hx = nx - ny * s, hy = ny + nx * s, l = largo(hx, hy);
      b.hilos.push({ x: hx / l, y: hy / l });
    }
    pasa.push({ tipo: "pared", bola: i, x: nx, y: ny });
  }

  for (let a = 0; a < vivas.length; a++) for (let c = a + 1; c < vivas.length; c++) {
    const p = e.bolas[vivas[a]!]!, q = e.bolas[vivas[c]!]!, dx = q.x - p.x, dy = q.y - p.y, d = largo(dx, dy) || 1e-6;
    if (d >= 2 * R) continue;
    const nx = dx / d, ny = dy / d, k = (2 * R - d) / 2, v = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
    p.x -= nx * k; p.y -= ny * k; q.x += nx * k; q.y += ny * k;
    if (v <= 0) continue;
    p.vx -= v * nx; p.vy -= v * ny; q.vx += v * nx; q.vy += v * ny;
    pasa.push({ tipo: "choque", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  }

  // Una pelota rompe todos los hilos ajenos que toca, de punta a punta: también junto a la pared.
  for (const i of vivas) {
    const b = e.bolas[i]!;
    b.hilos = b.hilos.filter((h) => {
      const lx = h.x - b.x, ly = h.y - b.y, l2 = lx * lx + ly * ly || 1e-9;
      for (const j of vivas) {
        if (j === i) continue;
        const o = e.bolas[j]!, u = Math.max(0, Math.min(1, ((o.x - b.x) * lx + (o.y - b.y) * ly) / l2));
        const x = b.x + u * lx, y = b.y + u * ly, ex = x - o.x, ey = y - o.y;
        if (ex * ex + ey * ey >= A * A) continue;
        pasa.push({ tipo: "corte", bola: i, por: j, x, y });
        return false;
      }
      return true;
    });
  }

  const caen = vivas.filter((i) => !e.bolas[i]!.hilos.length);
  // Si las últimas caen en el mismo paso, el azar salva a una: nunca hay empate.
  if (caen.length === vivas.length) caen.splice(Math.floor(e.azar() * caen.length), 1);
  for (const i of caen) {
    const b = e.bolas[i]!;
    b.vivo = false; e.lugares.unshift(i);
    pasa.push({ tipo: "fuera", bola: i, x: b.x, y: b.y });
  }
  const quedan = vivas.filter((i) => e.bolas[i]!.vivo);
  if (quedan.length === 1 || e.paso >= HILO.tope) {
    quedan.sort((a, b) => e.bolas[b]!.hilos.length - e.bolas[a]!.hilos.length || a - b);
    e.fin = true; e.gana = quedan[0]!; e.lugares = quedan.concat(e.lugares);
    pasa.push({ tipo: "fin", bola: e.gana });
  }
  return pasa;
}

/** El camino que haría la bola si nadie la tocara: la línea punteada de «Tres tiros». */
export function caminoHilo(b: PuntoHilo, x: number, y: number, rebotes = 2): PuntoHilo[] {
  let px = b.x, py = b.y, dx = x - px, dy = y - py;
  const d = largo(dx, dy) || 1, L = 1 - R, pts: PuntoHilo[] = [{ x: px, y: py }];
  dx /= d; dy /= d;
  for (let k = 0; k <= rebotes; k++) {
    const m = px * dx + py * dy, t = -m + Math.sqrt(Math.max(0, m * m - (px * px + py * py - L * L)));
    px += dx * t; py += dy * t; pts.push({ x: px, y: py });
    const nx = px / L, ny = py / L, p = dx * nx + dy * ny;
    dx -= 2 * p * nx; dy -= 2 * p * ny;
  }
  return pts;
}

/** Aplica un toque en el paso actual. En «Tres tiros» solo valen los tres momentos. */
export function tocaHilo(e: PartidaHilo, modo: ModoHilo, tuya: number, t: ToqueHilo): boolean {
  if (modo === "mira" || t.paso !== e.paso || !Number.isInteger(t.x) || !Number.isInteger(t.y)) return false;
  if (Math.abs(t.x) > 1000 || Math.abs(t.y) > 1000) return false;
  if (modo === "tiros") {
    if (!HILO.tiros.includes(e.paso)) return false;
    e.bolas[tuya]!.listo = 0;
  }
  return impulsaHilo(e, tuya, t.x / 1000, t.y / 1000);
}

/**
 * Vuelve a jugar una partida entera con lo que mandó el teléfono. Un solo toque
 * imposible (fuera de orden, sin recargar, fuera de la arena) la anula.
 */
export function repiteHilo(semilla: number, quien: QuienHilo[], modo: ModoHilo, tuya: number, toques: ToqueHilo[]):
  { valida: true; lugar: number; pasos: number } | { valida: false } {
  const e = creaHilo(semilla, quien);
  let k = 0;
  while (!e.fin) {
    const t = toques[k];
    if (t && t.paso <= e.paso) {
      if (!tocaHilo(e, modo, tuya, t)) return { valida: false };
      k++;
      if (toques[k]?.paso === e.paso) return { valida: false };
    }
    avanzaHilo(e);
  }
  return k === toques.length ? { valida: true, lugar: e.lugares.indexOf(tuya) + 1, pasos: e.paso } : { valida: false };
}
