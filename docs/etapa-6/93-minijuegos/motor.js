// Generado por armar.mjs desde packages/reglas/src/ultimo-hilo.ts. No editar.
window.Hilo=(()=>{
/**
 * JAFFETT23 · Último hilo, el primer minijuego
 * ---------------------------------------------------------------------------
 * Bolas con los colores de un equipo o un país rebotan dentro de un círculo. Al
 * cruzar los hilos de otra, se los cortan; al tocar la pared, ganan dos. Gana la
 * última que conserve uno. Artefactos 92 y 93; decisiones.md §24, 26 dic 2026.
 *
 * La misma semilla y los mismos toques dan siempre la misma partida, en el
 * teléfono y en el servidor: así se comprueba una victoria sin creerle al
 * teléfono. Por eso aquí solo hay sumas, productos, divisiones y raíces, que son
 * exactas en todos los motores. Nada de Math.sin, Math.cos, Math.hypot ni «**»,
 * que cada motor puede redondear distinto.
 *
 * La arena es un círculo de radio 1. Cada paso son 1/120 de segundo.
 */

                                                  
/** «solo» rebota sin que nadie la toque. */
                                                 
                                                 
                                    
                                                                       
                                                                    
                                                                           
                                                                
                     
  
                        
                                                         
                                            
                                                                      
                                                         
                                  
                           
                                                                    
                                                                                       
  
/** Un toque: el paso en que se dio y a dónde, en milésimas de la arena. */
                                                               

const HILO = {
  dt: 1 / 120, radio: 0.082, velocidad: 1.15, impulso: 1.75,
  minBolas: 3, maxBolas: 8,
  /** Entre todas nunca pasan de 200 al arrancar: es lo que se dibuja en cada cuadro. */
  hilosPorBola: 50, hilosEnTotal: 200,
  recarga: 132, corte: 8, nuevos: 2, gracia: 60,
  /** Desde aquí la pared ya no da hilos, para que la partida acabe. */
  sinHiloNuevo: 30 * 120,
  tope: 90 * 120,
  /** Los tres momentos de «Tres tiros». */
  tiros: [0, 960, 1920]                     ,
}         ;

const { dt: DT, radio: R, velocidad: VEL } = HILO;
const VUELTA = 6.283185307179586;

/** Mulberry32: enteros de 32 bits, idéntico en todos los motores. */
function azarDe(semilla        )               {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const largo = (x        , y        ) => Math.sqrt(x * x + y * y);

/** El punto del círculo en esa fracción de vuelta, con una serie propia en vez de Math.cos. */
function enElAro(vueltas        )            {
  let a = (vueltas - Math.floor(vueltas + 0.5)) * VUELTA; // entre −π y π
  a /= 8;
  const q = a * a;
  let s = a * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72))));
  let c = 1 - q / 2 * (1 - q / 12 * (1 - q / 30 * (1 - q / 56)));
  for (let k = 0; k < 3; k++) { const s2 = 2 * s * c; c = c * c - s * s; s = s2; }
  const d = largo(c, s);
  return { x: c / d, y: s / d };
}

const hilosAlArrancar = (bolas        ) => Math.min(HILO.hilosPorBola, Math.floor(HILO.hilosEnTotal / bolas));

/** Quién mueve cada bola. En «mira» nadie toca nada: Pronos solo elige a otra. */
function quienesHilo(modo          , bolas        , tuya        , dePronos               )              {
  if (!Number.isInteger(bolas) || bolas < HILO.minBolas || bolas > HILO.maxBolas) throw new RangeError("bolas");
  if (!Number.isInteger(tuya) || tuya < 0 || tuya >= bolas) throw new RangeError("tuya");
  if (dePronos !== null && (!Number.isInteger(dePronos) || dePronos < 0 || dePronos >= bolas || dePronos === tuya)) throw new RangeError("dePronos");
  return Array.from({ length: bolas }, (_, i) =>
    modo === "mira" ? "solo" : i === tuya ? "tu" : i === dePronos ? "pronos" : "solo");
}

function creaHilo(semilla        , quien             )              {
  const azar = azarDe(semilla), n = quien.length, hilos = hilosAlArrancar(n);
  const ancho = Math.min(0.8, 2.4 / n) / VUELTA;
  const bolas = quien.map((q, i)           => {
    const v = i / n - 0.25, lugar = enElAro(v), rumbo = enElAro(azar());
    return {
      quien: q, vivo: true, x: lugar.x * 0.5, y: lugar.y * 0.5, vx: rumbo.x * VEL, vy: rumbo.y * VEL, vel: VEL,
      listo: 0, piensa: 40 + Math.floor(azar() * 80), corta: 0,
      hilos: Array.from({ length: hilos }, (_, k) => enElAro(v + ancho * ((2 * k) / (hilos - 1) - 1))),
    };
  });
  return { paso: 0, azar, bolas, fin: false, gana: null, lugares: [] };
}

/** Manda la bola hacia ese punto. Falso si está fuera o todavía recarga. */
function impulsaHilo(e             , bola        , x        , y        )          {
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
function apuntaHilo(e             , bola        , error = 0.35)                   {
  let r                  = null;
  e.bolas.forEach((o, i) => { if (i !== bola && o.vivo && (!r || o.hilos.length > r.hilos.length)) r = o; });
  const rival = r                   , h = rival?.hilos[rival.hilos.length >> 1];
  if (!rival || !h) return null;
  return error === 0
    ? { x: (rival.x + h.x) / 2, y: (rival.y + h.y) / 2 }
    : { x: (rival.x + h.x) / 2 + (e.azar() - 0.5) * error, y: (rival.y + h.y) / 2 + (e.azar() - 0.5) * error };
}

/** Un paso de 1/120 de segundo. Devuelve lo que pasó, para el sonido, la vibración y las chispas. */
function avanzaHilo(e             )               {
  const pasa               = [];
  if (e.fin) return pasa;
  e.paso++;
  const vivas = e.bolas.map((_, i) => i).filter((i) => e.bolas[i] .vivo);

  for (const i of vivas) {
    const b = e.bolas[i] ;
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
    if (e.paso < HILO.sinHiloNuevo) for (let k = 0; k < HILO.nuevos; k++) {
      const s = (k - (HILO.nuevos - 1) / 2) * 0.06, hx = nx - ny * s, hy = ny + nx * s, l = largo(hx, hy);
      b.hilos.push({ x: hx / l, y: hy / l });
    }
    pasa.push({ tipo: "pared", bola: i, x: nx, y: ny });
  }

  for (let a = 0; a < vivas.length; a++) for (let c = a + 1; c < vivas.length; c++) {
    const p = e.bolas[vivas[a] ] , q = e.bolas[vivas[c] ] , dx = q.x - p.x, dy = q.y - p.y, d = largo(dx, dy) || 1e-6;
    if (d >= 2 * R) continue;
    const nx = dx / d, ny = dy / d, k = (2 * R - d) / 2, v = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
    p.x -= nx * k; p.y -= ny * k; q.x += nx * k; q.y += ny * k;
    if (v <= 0) continue;
    p.vx -= v * nx; p.vy -= v * ny; q.vx += v * nx; q.vy += v * ny;
    pasa.push({ tipo: "choque", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  }

  // Cada bola corta un hilo a la vez; el turno rota para que ningún lugar de salida lleve ventaja.
  const turno = e.paso % vivas.length;
  for (let t = 0; t < vivas.length; t++) {
    const i = vivas[(t + turno) % vivas.length] , b = e.bolas[i] ;
    b.hilos = b.hilos.filter((h) => {
      const lx = h.x - b.x, ly = h.y - b.y, l2 = lx * lx + ly * ly || 1e-9;
      for (const j of vivas) {
        const o = e.bolas[j] ;
        if (j === i || o.corta > e.paso || e.paso < HILO.gracia) continue;
        const u = ((o.x - b.x) * lx + (o.y - b.y) * ly) / l2;
        if (u <= 0.04 || u > 1) continue;
        const x = b.x + u * lx, y = b.y + u * ly, ex = x - o.x, ey = y - o.y;
        if (ex * ex + ey * ey >= R * R * 0.55) continue;
        o.corta = e.paso + HILO.corte;
        pasa.push({ tipo: "corte", bola: i, por: j, x, y });
        return false;
      }
      return true;
    });
  }

  const caen = vivas.filter((i) => !e.bolas[i] .hilos.length);
  // Si las últimas caen en el mismo paso, el azar salva a una: nunca hay empate.
  if (caen.length === vivas.length) caen.splice(Math.floor(e.azar() * caen.length), 1);
  for (const i of caen) {
    const b = e.bolas[i] ;
    b.vivo = false; e.lugares.unshift(i);
    pasa.push({ tipo: "fuera", bola: i, x: b.x, y: b.y });
  }
  const quedan = vivas.filter((i) => e.bolas[i] .vivo);
  if (quedan.length === 1 || e.paso >= HILO.tope) {
    quedan.sort((a, b) => e.bolas[b] .hilos.length - e.bolas[a] .hilos.length || a - b);
    e.fin = true; e.gana = quedan[0] ; e.lugares = quedan.concat(e.lugares);
    pasa.push({ tipo: "fin", bola: e.gana });
  }
  return pasa;
}

/** El camino que haría la bola si nadie la tocara: la línea punteada de «Tres tiros». */
function caminoHilo(b           , x        , y        , rebotes = 2)              {
  let px = b.x, py = b.y, dx = x - px, dy = y - py;
  const d = largo(dx, dy) || 1, L = 1 - R, pts              = [{ x: px, y: py }];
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
function tocaHilo(e             , modo          , tuya        , t           )          {
  if (modo === "mira" || t.paso !== e.paso || !Number.isInteger(t.x) || !Number.isInteger(t.y)) return false;
  if (Math.abs(t.x) > 1000 || Math.abs(t.y) > 1000) return false;
  if (modo === "tiros") {
    if (!HILO.tiros.includes(e.paso)) return false;
    e.bolas[tuya] .listo = 0;
  }
  return impulsaHilo(e, tuya, t.x / 1000, t.y / 1000);
}

/**
 * Vuelve a jugar una partida entera con lo que mandó el teléfono. Un solo toque
 * imposible (fuera de orden, sin recargar, fuera de la arena) la anula.
 */
function repiteHilo(semilla        , quien             , modo          , tuya        , toques             ) 
                                                                     {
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

return {HILO,enElAro,hilosAlArrancar,quienesHilo,creaHilo,impulsaHilo,apuntaHilo,avanzaHilo,caminoHilo,tocaHilo,repiteHilo};
})();
window.CARA="<svg viewBox=\"10 2 100 100\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\"><defs><radialGradient id=\"g-yo\" cx=\"35%\" cy=\"28%\" r=\"90%\"><stop offset=\"0\" stop-color=\"#dfcbff\"/><stop offset=\".55\" stop-color=\"#B78CFF\"/><stop offset=\"1\" stop-color=\"#9873d6\"/></radialGradient></defs><path d=\"M60.0 32.4C67.2 32.2 76.7 35.9 82.0 40.8C87.4 45.7 92.2 55.0 92.1 62.0C92.1 69.0 87.2 78.0 81.8 83.0C76.5 88.0 66.9 92.5 60.0 92.2C53.1 91.8 45.5 85.7 40.5 80.7C35.6 75.7 30.5 68.5 30.3 62.0C30.0 55.5 34.1 46.8 39.0 41.9C44.0 36.9 52.8 32.6 60.0 32.4Z\" fill=\"url(#g-yo)\" stroke=\"#1B1030\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M41.2678934731841 52.40545172224753q3-11 15-13\" fill=\"none\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linecap=\"round\" opacity=\".7\"/><ellipse cx=\"40\" cy=\"71\" rx=\"5\" ry=\"3\" fill=\"#FF5D8F\" opacity=\".35\"/><ellipse cx=\"80\" cy=\"71\" rx=\"5\" ry=\"3\" fill=\"#FF5D8F\" opacity=\".35\"/><path d=\"M53 72q7 7 14 0\" fill=\"none\" stroke=\"#1B1030\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"49\" cy=\"61\" r=\"4.2\" fill=\"#1B1030\"/><circle cx=\"71\" cy=\"61\" r=\"4.2\" fill=\"#1B1030\"/></svg>";
