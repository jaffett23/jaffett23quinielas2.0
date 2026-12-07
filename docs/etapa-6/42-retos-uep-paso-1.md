# Retos de Último en pie · paso 1, descubrimiento

Tema 2 de la Etapa 6 (orden fijado por Braulio el 6 de diciembre de 2026). Escrito el 7 de
diciembre de 2026, **sin código ni diseño**: espera validación antes del paso 2.

## 1. Qué hay hoy

### Los retos (todos de quiniela, todos contra Pronos)

| Tipo | Ámbito | Chispas | Cuándo cobra |
|---|---|---|---|
| `ganale` | jornada | 40 | Al cerrar la jornada, más puntos que Pronos |
| `el_que_fallo` | jornada | 60 | Un exacto tuyo donde Pronos sacó 0 o 1 |
| `cinco_resultados` | semana | 25 | 5 resultados en la semana, entre todas las ligas |
| `todo_a_tiempo` | jornada | 10 | Todo lleno antes del primer partido |

Leído en la base el 7 de diciembre de 2026: 136 retos resueltos y **2 cobrados (70 Chispas)**.

La maquinaria ya sirve casi entera:

- `retos_tipos` (tipo, ámbito, monto, orden, activo): un reto es una fila. El ámbito solo
  admite `jornada` o `semana`.
- `retos` (una instancia por jornada o por semana) y `retos_usuario` (resuelto por persona,
  llave primaria que impide resolver dos veces).
- `resolver_retos()` (020): crea las instancias, resuelve y paga con `monedas_asentar(...,
  'reto', id)`, cuya llave impide pagar dos veces. Corre en la ingesta después de calificar.
- El panel `/panel/retos` (`admin_retos`, `admin_reto_cambiar`) ya es genérico: monto,
  encender y apagar, con auditoría.
- Avisos: familia `retos` (bloque 5 de 030), bajo el interruptor «Retos de Pronos».
- Logro `chispas_doradas`: 10 retos cobrados, **de cualquier tipo**.
- Logro `corazon`: terminar una edición de Último en pie con vidas (no paga Chispas, da la pieza).

### Último en pie

- `uep_elecciones` (una por persona y jornada, sin repetir equipo por ciclo, `resultado`
  gano/fallo, `anulada`) y `uep_estado` (vidas, ciclo, diferencia, `oficial` para separar a
  los espectadores, `edicion_id`).
- `uep_ediciones` (primera y última jornada, `arranca` desde 043). `recalcular_uep` lleva las
  vidas. Desde 045 **Pronos juega** con las mismas reglas.
- En la app: `uep/[clave].tsx` con tres pestañas (Elegir, En pie, Historial) y la cabecera
  con vidas y situación (`uep/Situacion.tsx`).
- En la base hoy: 11 elecciones de 3 personas; ediciones abiertas en LaLiga, NFL, Premier y
  Serie A, casi todos como espectadores porque se abrió el 4 de diciembre.

## 2. Dos trampas que este tema tiene que esquivar

1. **Una fila nueva en `retos_tipos` rompe la pestaña de Pronos de las apps instaladas.**
   `pronos_pantalla` devuelve *todos* los tipos activos y `Piezas.tsx` hace
   `t.pronos.reto[r.tipo].titulo`: un tipo que el texto no conoce es `undefined.titulo` y la
   pestaña se cae. Remedio: una columna `juego` (`quiniela` | `uep`) en `retos_tipos`, y
   `pronos_pantalla` reescrita para pedir solo `quiniela`, **en la misma migración que
   inserta los nuevos**. Así ninguna versión vieja los ve.
2. **Los avisos de retos dicen «Retos de Pronos» y llevan a `/pronos`.** Los de Último en pie
   tienen que ir por el interruptor `uep`, con su texto y a `/uep/<liga>`; si no, el `else
   r.tipo` del bloque 5 mandaría la clave cruda.

## 3. Ideas de retos (para elegir en el paso 2)

Ideas de `docs/ESTADO.md` más tres que salen de que Pronos ya juega:

| # | Reto | Ámbito | Monto sugerido | Notas |
|---|---|---|---|---|
| A | **De visita**: elige a un visitante y sobrevive | jornada | 15 | Fácil de explicar, cobra seguido |
| B | **El que él perdió**: sobrevive una jornada en la que Pronos perdió vida | jornada | 30 | El gemelo de «El que él falló» |
| C | **Racha de 3**: tres jornadas seguidas ganando | edición, una vez | 50 | Un empate o no elegir corta la racha |
| D | **Contra la corriente**: gana con el equipo menos elegido de tu liga en tu país | jornada | 40 | Solo con 10 o más elecciones esa jornada; con la gente de hoy casi nunca se activaría |
| E | **A media edición con 4 o más vidas** | edición | 60 | Se resuelve al cerrar la jornada de la mitad |
| F | **Intacto**: termina la edición con las 5 vidas | edición | 150 | Muy difícil; convive con el logro `corazon`, que es por terminar con alguna |
| G | **Más vivo que Pronos**: termina la edición con más vidas que él | edición | 80 | Cierra el círculo del rival |

Recomendación: **A, B, C y G**. Dos que cobran a menudo y dos de largo aliento; D espera a que
haya volumen y F se superpone con el corazón.

## 4. Alcance propuesto

- **Base (migración 048):** `retos_tipos.juego`; ámbito nuevo `edicion` (`retos.edicion_id` y
  el candado de «un solo ámbito» de tres vías); los tipos elegidos; `resolver_retos` reescrito
  con una sección por reto que lee `uep_elecciones`, `uep_estado` y `uep_ediciones`, **sin
  Pronos**; `pronos_pantalla` filtrada a quiniela; una lectura nueva (o `uep_liga` ampliada)
  con los retos de esa liga y su avance; bloque de avisos por el interruptor `uep`.
- **Regla pura:** `packages/reglas/src/retos-uep.ts` con sus pruebas (racha, visitante, mitad
  de edición, comparación con Pronos), para que la base y la app digan lo mismo.
- **App:** la pieza de retos dentro de `uep/[clave]` (dónde exactamente es del artefacto),
  textos en `es.ts` y `en.ts`, y los nombres en el movimiento de Chispas de Yo.
- **Panel:** nada estructural; solo los nombres nuevos en `panel-textos.ts` y separar
  «Quiniela» y «Último en pie» en la tabla.
- **Sitio y reglas públicas:** una línea en `packages/legal` (reglas) si se enseña el monto.

## 5. Preguntas para decidir

1. **Cuáles** retos (recomiendo A, B, C y G) y sus montos.
2. **Espectadores:** recomiendo que cobren los de jornada (A y B) y no los de edición (C y G),
   que son de la edición oficial.
3. **El logro `chispas_doradas`** («Cobra 10 retos de Pronos»): ¿cuentan los de Último en pie?
   Recomiendo que sí y cambiar el texto a «Cobra 10 retos».
4. **Dónde se ven:** solo dentro de cada liga de Último en pie (recomendado) o también en la
   pestaña de Pronos.

## 6. Compilación

**No hace falta.** Todo es SQL, TypeScript y textos: viaja por OTA a `preview` y, cuando
Braulio lo diga, a `production`. Lo nativo de la Etapa 6 sigue siendo solo Coin y widgets.

## 7. Pasos

1. **Descubrimiento** (este documento) · espera validación.
2. **Artefacto 42** con tres variantes de la pieza de retos dentro de Último en pie, ya con
   los retos elegidos.
3. **Construcción:** regla con pruebas, migración 048 con su ensayo que se deshace (el `.sql`
   en `/mnt/project-files/` para el SQL Editor), app, textos y panel. Prueba a 390 px en el
   arnés y OTA a `preview`.
4. **Cierre:** Braulio aplica la 048 y prueba en el iPhone; se comprueba en la base que
   `resolver_retos` cree y resuelva los nuevos.
