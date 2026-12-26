// node medir.cjs · cuánto dura una partida, si es pareja y si la habilidad cuenta
const H = require("./motor.js"), N = +process.argv[2] || 2000;
if (process.argv[3]) [H.CFG.CORTE, H.CFG.NUEVOS, H.CFG.GRACIA] = process.argv[3].split(",").map(Number);
const SOLO = process.argv[4];
const pct = (a, p) => a[Math.floor((a.length - 1) * p)];
function corre(nombre, quien, tuMano) {
  if (SOLO && !nombre.startsWith(SOLO)) return;
  const g = quien.map(() => 0), dur = [], primero = []; let tope = 0;
  for (let s = 1; s <= N; s++) {
    const e = H.crea({ semilla: s, quien }); let pr = 0, tiros = 0;
    while (!e.fin) {
      if (tuMano) tuMano(e);
      for (const v of H.avanza(e)) if (v.t === "fuera" && !pr) pr = e.paso / 120;
    }
    if (e.paso >= H.TOPE) tope++;
    g[e.gana]++; dur.push(e.paso / 120); primero.push(pr);
  }
  dur.sort((a, b) => a - b); primero.sort((a, b) => a - b);
  console.log(nombre.padEnd(34), "gana % ", g.map((x) => ((100 * x) / N).toFixed(1)).join(" / "), "· dura p10/p50/p90", [0.1, 0.5, 0.9].map((p) => pct(dur, p).toFixed(1)).join("/"), "· primer fuera p50", pct(primero, 0.5).toFixed(1), "· al tope", tope);
}
const S = "solo";
corre("Sin tocar, 4", [S, S, S, S]);
corre("Sin tocar, 2", [S, S]);
corre("Sin tocar, 8", Array(8).fill(S));
corre("B · no tocas nada", ["tu", S, "pronos", S]);
const mano = (error, reaccion) => (e) => { const b = e.bolas[0]; if (b.vivo && e.paso > b.listo + reaccion) { const m = H.mira(e, b, error); if (m) H.impulso(e, 0, m[0], m[1]); } };
corre("B · tocas al azar", ["tu", S, "pronos", S], (e) => { const b = e.bolas[0]; if (b.vivo && e.paso > b.listo + 40) H.impulso(e, 0, e.rnd() * 2 - 1, e.rnd() * 2 - 1); });
corre("B · apuntas a sus hilos", ["tu", S, "pronos", S], mano(0.3, 40));
corre("C · 3 tiros apuntados (0, 8, 16 s)", ["tu", S, "pronos", S], (e) => { const b = e.bolas[0]; if (b.vivo && (e.paso === 0 || e.paso === 960 || e.paso === 1920)) { b.listo = 0; const m = H.mira(e, b, 0.3); if (m) H.impulso(e, 0, m[0], m[1]); } });
