# Capturas de la ficha de la App Store (iPhone 6.3", 6.5" y 6.9") y tarjeta del clip

Se corre **desde la raíz del repo**. No escribe nada en Supabase.

1. `node scripts/tienda-capturas/datos.mjs` · lee con la llave pública los partidos y equipos REALES → `datos.json`.
2. `cd apps/movil && npx expo export --platform web --output-dir ../../scripts/tienda-capturas/web` y `node scripts/tienda-capturas/servir.mjs &` (puerto 8099, sirve en `/app`).
3. `node scripts/tienda-capturas/escenas.mjs <liga|inicio|vivo|pronos|grupo|yo>` · captura la app real a 402 × 827 a 3×
   (el resto, 47 px, es la barra de estado que dibuja `componer.mjs`). Las respuestas de la base van simuladas desde el
   navegador (`mocks.mjs`, `arnes.mjs`): partidos y equipos reales; persona, marcadores, grupos y amigos inventados;
   el partido «en juego» de En vivo es un partido real con marcador inventado.
4. `node scripts/tienda-capturas/componer.mjs` → `marca/tienda-apple/capturas/` (3 variantes × 6 pantallas).
   Otros tamaños, misma composición: `ANCHO=1284 ALTO=2778 VARIANTES=c node scripts/tienda-capturas/componer.mjs marca/tienda-apple/capturas/iphone-6.5`
   y `ANCHO=1320 ALTO=2868 … iphone-6.9`. **Apple revisa cada tamaño por separado**: si uno se queda con
   capturas viejas, rechaza (5 de diciembre de 2026).
5. `node scripts/tienda-capturas/clip.mjs` → `marca/tienda-apple/clip/` (1800 × 1200, 3 variantes, sin texto).

## Google Play (7 de diciembre de 2026)

- **Capturas de teléfono:** la misma composición C, con marco de Android (cámara perforada, barra de estado y de
  gestos de Android) y a 1080 × 2160, la medida que Play ya aceptó en octubre:
  `ANCHO=1080 ALTO=2160 VARIANTES=c MARCO=android node scripts/tienda-capturas/componer.mjs marca/tienda-play/capturas`
- **Gráfico de funciones** (1024 × 500, sin alfa), tres variantes: `node scripts/tienda-play.mjs` → `marca/tienda-play/`.
