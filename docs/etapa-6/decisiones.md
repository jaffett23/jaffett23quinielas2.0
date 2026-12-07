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
