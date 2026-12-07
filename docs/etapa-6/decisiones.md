# Etapa 6 · decisiones

Los temas de después del lanzamiento, en el orden que Braulio fijó el 6 de diciembre de 2026
(`docs/ESTADO.md`). Cada pantalla o componente nuevo: artefacto con tres variantes, elección
de Braulio con su fecha, y entonces se construye.

## 1. Las bajas de la NFL

- **Paso 1 · qué manda el proveedor.** Medido el 7 de diciembre de 2026 y validado por
  Braulio el mismo día: `docs/proveedores/nfl-bajas.md`.
- **Paso 2 · el bloque en la previa.** Artefacto `41-bajas-nfl.html`, presentado el 7 de
  diciembre de 2026. **Decidido por Braulio el 7 de diciembre de 2026:**
  1. **Variante C · Frente a frente**: el marcador de bajas por lado y las dos plantillas
     enfrentadas por unidad (ataque, defensa, especiales), una píldora por jugador que se
     toca para ver su detalle. Sustituye a la fila «Bajas» del cara a cara.
  2. **Los inactivos por decisión técnica cuentan como baja**: entran al marcador y a las
     píldoras, con su propio color (gris).
  3. **La lista de lesionados no se enseña** (I.L., PUP y NFI fuera del bloque y del
     marcador).
  4. **Se pide la posición** con `/players`, una vez por semana y equipo (32 peticiones a la
     semana). Lo que no la traiga va en la fila «Sin posición».
  5. **Pronos usa las bajas como contexto** para su razón; el marcador sigue saliendo del
     modelo.
- **Paso 3 · construido el 7 de diciembre de 2026.**
  - Regla: `packages/reglas/src/bajas-nfl.ts` (lee el texto por partes, decide qué entra al
    partido por la semana, deja fuera la lista de lesionados, agrupa por unidad, traduce la
    zona). 9 pruebas sobre las respuestas reales de `docs/proveedores/muestras/`.
  - Ingesta (`detalles.ts`): bajas por equipo a 48 h, 24 h y 75 min; plantilla con posiciones
    cada 6 días por equipo; un equipo que llega vacío conserva lo guardado. Se guardan en
    `partido_detalle.datos.bajas` como `{ nfl: true, local, visitante }`; `null` en un lado es
    «el proveedor no las mandó».
  - Base: migración 047 (`nfl_posiciones` y `detalle_pendiente` con las columnas de la NFL).
  - App: `BloqueBajasNfl` en `liga/Previa.tsx`; en la NFL sustituye a la fila «Bajas» del cara
    a cara. Colores nuevos en `tema.ts`: `ambar`, `ambarTinta`, `rojoVelo`, `ambarVelo`.
  - Pronos: recibe cuántas bajas hay por lado y, en la NFL, hasta cinco nombres con posición y
    estatus, sin la decisión técnica. El marcador no cambia.
  - Probado en el navegador a 390 px con el arnés de `scripts/tienda-capturas` y cuatro escenas
    reales (Seahawks–Cowboys con y sin datos de Dallas, Steelers–Texans y Browns–Bengals):
    sin desborde y con el detalle al tocar. **Sin probar:** en el teléfono, y la ingesta contra
    la base hasta que se aplique la 047.

## 2. Los retos de Último en pie

- **Paso 1 · descubrimiento.** Presentado el 7 de diciembre de 2026:
  `docs/etapa-6/42-retos-uep-paso-1.md`. Espera validación de Braulio (qué retos, montos,
  espectadores, el logro `chispas_doradas` y dónde se ven).
