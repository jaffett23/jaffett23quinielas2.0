# Capturas de la ficha de la App Store (iPhone 6.3", 1206 × 2622) y tarjeta del clip

Se corre **desde la raíz del repo**. No escribe nada en Supabase.

1. `node scripts/tienda-capturas/datos.mjs` · lee con la llave pública los partidos y equipos REALES → `datos.json`.
2. `cd apps/movil && npx expo export --platform web --output-dir ../../scripts/tienda-capturas/web` y `node scripts/tienda-capturas/servir.mjs &` (puerto 8099, sirve en `/app`).
3. `node scripts/tienda-capturas/escenas.mjs <liga|inicio|vivo|pronos|grupo|yo>` · captura la app real a 402 × 827 a 3×
   (el resto, 47 px, es la barra de estado que dibuja `componer.mjs`). Las respuestas de la base van simuladas desde el
   navegador (`mocks.mjs`, `arnes.mjs`): partidos y equipos reales; persona, marcadores, grupos y amigos inventados;
   el partido «en juego» de En vivo es un partido real con marcador inventado.
4. `node scripts/tienda-capturas/componer.mjs` → `marca/tienda-apple/capturas/` (3 variantes × 6 pantallas).
5. `node scripts/tienda-capturas/clip.mjs` → `marca/tienda-apple/clip/` (1800 × 1200, 3 variantes, sin texto).
