// Último hilo · el motor del prototipo (Etapa 6 · 92, 26 dic 2026).
// Puro y repetible: la misma semilla y los mismos toques dan siempre la misma partida.
// La arena es un círculo de radio 1. Cada paso son 1/120 de segundo.
(function (raiz) {
  const DT = 1 / 120, R = 0.082, VEL = 1.15, HILOS = 50, RECARGA = 132, SIN_HILO_NUEVO = 30 * 120, TOPE = 90 * 120;
  // CORTE: una bola corta un hilo cada tantos pasos, no el abanico entero de golpe. GRACIA: al arrancar nadie corta.
  const CFG = { CORTE: 8, NUEVOS: 2, GRACIA: 60 };

  function azar(semilla) {
    let a = semilla >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function punto(x, y) { const d = Math.hypot(x, y); return { x: x / d, y: y / d }; }

  // quien: "solo" (rebota sin que nadie lo toque), "tu" o "pronos"
  function crea({ semilla = 1, quien = ["solo", "solo", "solo", "solo"], hilos = HILOS } = {}) {
    const rnd = azar(semilla), n = quien.length;
    const bolas = quien.map((q, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, ancho = Math.min(0.8, 2.4 / n), rumbo = rnd() * 2 * Math.PI;
      return {
        i, quien: q, vivo: true, x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5,
        vx: Math.cos(rumbo) * VEL, vy: Math.sin(rumbo) * VEL, vel: VEL, listo: 0, piensa: 40 + Math.floor(rnd() * 80), salio: 0, corto: 0,
        hilos: Array.from({ length: hilos }, (_, k) => {
          const b = a + ancho * ((2 * k) / Math.max(1, hilos - 1) - 1);
          return { x: Math.cos(b), y: Math.sin(b) };
        }),
      };
    });
    return { paso: 0, rnd, bolas, fin: false, gana: null, lugares: [] };
  }

  function impulso(e, i, x, y) {
    const b = e.bolas[i];
    if (!b.vivo || e.fin || e.paso < b.listo) return false;
    const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
    if (d < 0.001) return false;
    b.vel = VEL * 1.75; b.vx = (dx / d) * b.vel; b.vy = (dy / d) * b.vel; b.listo = e.paso + RECARGA;
    return true;
  }

  // A dónde apunta Pronos: a la mitad del abanico de quien tiene más hilos, y a veces falla.
  function mira(e, b, error = 0.35) {
    let r = null;
    for (const o of e.bolas) if (o !== b && o.vivo && (!r || o.hilos.length > r.hilos.length)) r = o;
    if (!r) return null;
    const h = r.hilos[r.hilos.length >> 1];
    return [(r.x + h.x) / 2 + (e.rnd() - 0.5) * error, (r.y + h.y) / 2 + (e.rnd() - 0.5) * error];
  }

  function avanza(e) {
    const ev = [];
    if (e.fin) return ev;
    e.paso++;
    const vivos = e.bolas.filter((b) => b.vivo);
    for (const b of vivos) {
      if (b.quien === "pronos" && e.paso >= b.piensa) {
        const m = mira(e, b);
        if (m) impulso(e, b.i, m[0], m[1]);
        b.piensa = e.paso + RECARGA + 30 + Math.floor(e.rnd() * 110);
      }
      const v = Math.hypot(b.vx, b.vy) || 1;
      b.vel += (VEL - b.vel) * 0.012;
      b.vx = (b.vx / v) * b.vel; b.vy = (b.vy / v) * b.vel;
      b.x += b.vx * DT; b.y += b.vy * DT;
      const d = Math.hypot(b.x, b.y);
      if (d > 1 - R) {
        const nx = b.x / d, ny = b.y / d, p = b.vx * nx + b.vy * ny;
        b.x = nx * (1 - R); b.y = ny * (1 - R);
        if (p > 0) {
          b.vx -= 2 * p * nx; b.vy -= 2 * p * ny;
          const g = (e.rnd() - 0.5) * 0.5, gx = b.vx - b.vy * g, gy = b.vy + b.vx * g;
          b.vx = gx; b.vy = gy;
          if (e.paso < SIN_HILO_NUEVO) for (let k = 0; k < CFG.NUEVOS; k++) { const g2 = (k - (CFG.NUEVOS - 1) / 2) * 0.06; b.hilos.push(punto(nx - ny * g2, ny + nx * g2)); }
          ev.push({ t: "pared", i: b.i, x: nx, y: ny });
        }
      }
    }
    for (let a = 0; a < vivos.length; a++) for (let c = a + 1; c < vivos.length; c++) {
      const p = vivos[a], q = vivos[c], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
      if (d < 2 * R) {
        const nx = dx / d, ny = dy / d, k = (2 * R - d) / 2, v = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        p.x -= nx * k; p.y -= ny * k; q.x += nx * k; q.y += ny * k;
        if (v > 0) { p.vx -= v * nx; p.vy -= v * ny; q.vx += v * nx; q.vy += v * ny; ev.push({ t: "choque", x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }); }
      }
    }
    // Cada bola corta un hilo a la vez: el turno rota para que ninguna esquina lleve ventaja.
    const turno = e.paso % vivos.length, orden = vivos.slice(turno).concat(vivos.slice(0, turno));
    for (const b of orden) {
      const quedan = [];
      for (const h of b.hilos) {
        const lx = h.x - b.x, ly = h.y - b.y, l2 = lx * lx + ly * ly || 1e-9;
        let corta = null;
        for (const o of vivos) {
          if (o === b || o.corto > e.paso || e.paso < CFG.GRACIA) continue;
          const u = ((o.x - b.x) * lx + (o.y - b.y) * ly) / l2;
          if (u <= 0.04 || u > 1) continue;
          const ex = b.x + u * lx - o.x, ey = b.y + u * ly - o.y;
          if (ex * ex + ey * ey < R * R * 0.55) { o.corto = e.paso + CFG.CORTE; corta = { t: "corte", i: b.i, por: o.i, x: b.x + u * lx, y: b.y + u * ly }; break; }
        }
        if (corta) ev.push(corta); else quedan.push(h);
      }
      b.hilos = quedan;
    }
    const caen = vivos.filter((b) => !b.hilos.length);
    // Si caen todos en el mismo paso, gana quien tenga menor turno al azar: nunca hay empate.
    if (caen.length === vivos.length) caen.splice(Math.floor(e.rnd() * caen.length), 1);
    for (const b of caen) { b.vivo = false; b.salio = e.paso; e.lugares.unshift(b.i); ev.push({ t: "fuera", i: b.i, x: b.x, y: b.y }); }
    const queda = e.bolas.filter((b) => b.vivo);
    if (queda.length === 1 || e.paso >= TOPE) {
      queda.sort((p, q) => q.hilos.length - p.hilos.length);
      e.fin = true; e.gana = queda[0].i; e.lugares = queda.map((b) => b.i).concat(e.lugares);
      ev.push({ t: "fin", i: e.gana });
    }
    return ev;
  }

  // El camino que haría la bola si nadie la tocara, para apuntar.
  function camino(b, x, y, rebotes = 2) {
    let px = b.x, py = b.y, dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const pts = [[px, py]], L = 1 - R;
    for (let k = 0; k <= rebotes; k++) {
      const m = px * dx + py * dy, t = -m + Math.sqrt(Math.max(0, m * m - (px * px + py * py - L * L)));
      px += dx * t; py += dy * t; pts.push([px, py]);
      const nx = px / L, ny = py / L, p = dx * nx + dy * ny;
      dx -= 2 * p * nx; dy -= 2 * p * ny;
    }
    return pts;
  }

  const Hilo = { CFG, DT, R, VEL, RECARGA, HILOS, SIN_HILO_NUEVO, TOPE, azar, crea, impulso, avanza, camino, mira };
  if (typeof module !== "undefined" && module.exports) module.exports = Hilo; else raiz.Hilo = Hilo;
})(typeof self !== "undefined" ? self : this);
