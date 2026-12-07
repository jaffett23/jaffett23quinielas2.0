# Las bajas de la NFL · lo que manda API-Sports

Paso 1 del tema 1 de la Etapa 6 (`docs/ESTADO.md`, «5. Las bajas de la NFL»). Medido el
**7 de diciembre de 2026, 05:43 UTC** (domingo en la noche en México), con la semana 13 recién
terminada salvo el lunes por la noche. Sin código de la app: solo lecturas.

Gasto de la medición: **unas 44 peticiones** del cupo de la NFL (las 32 franquicias, 4
repeticiones de las vacías, `/teams`, dos días de `/games`, dos pruebas de parámetros y
`/status`) y **una** de ESPN, de cotejo. El cupo del futbol no se tocó.

Las respuestas crudas de seis equipos están en
[`muestras/nfl-injuries-2026-12-07.json`](muestras/nfl-injuries-2026-12-07.json), sin tocar,
para escribir las pruebas de la traducción sobre datos reales.

---

## 1. La petición

```
GET https://v1.american-football.api-sports.io/injuries?team={id}
```

- **Solo acepta `team` o `player`.** Sin parámetros contesta «At least one parameter is
  required»; con `league=1`, «The League field do not exist». **No hay forma de pedir toda la
  liga de una vez**: son 32 peticiones para barrer la NFL.
- **No tiene `season` ni `week`.** Devuelve lo que el proveedor tenga vigente para ese equipo,
  mezclado (ver §4).
- **Sin paginación.** El equipo con más registros trajo 22.
- **Cabeceras:** `Cache-Control: no-store`, `Cf-Cache-Status: DYNAMIC`. No hay `Last-Modified`
  ni `ETag`: no se puede preguntar «¿cambió algo?» sin gastar la petición.
- Límite por minuto: **300** (`X-Ratelimit-Limit`). Barrer la liga entera cabe de sobra.

## 2. Los campos

Cada registro trae exactamente esto, y nada más:

```json
{
  "player": { "id": 961, "name": "Brandin Echols", "image": "https://media.api-sports.io/american-football/players/961.png" },
  "team":   { "id": 22,  "name": "Pittsburgh Steelers", "logo": "https://media.api-sports.io/american-football/teams/22.png" },
  "date": "2026-12-04",
  "status": "Sidelined",
  "description": "Quadriceps - Out for Week 13 vs. Houston. Expected Return - Week 14"
}
```

| Campo | Qué es | Notas |
|---|---|---|
| `player.id` | id del jugador en API-Sports | Estable; sirve para cruzar con `/players` y con los líderes del partido |
| `player.name` | nombre completo | En inglés, sin posición ni dorsal |
| `player.image` | foto del jugador | **No se usa** (ver §8) |
| `team.id` · `team.name` | el equipo | `team.logo` **nunca se usa**: es el logotipo del club |
| `date` | fecha del último cambio | **Solo día, sin hora ni zona** (`AAAA-MM-DD`) |
| `status` | categoría | **No es un catálogo limpio** (ver §3) |
| `description` | texto libre en inglés | Lleva zona del cuerpo, designación, semana, rival y regreso esperado |

**No trae:** posición, si es titular, tipo de lesión separado, hora del reporte, ni el
partido al que aplica. **No hay «Doubtful» en toda la liga esta semana** (tampoco en ESPN);
que exista como estatus queda **sin verificar**.

## 3. Cómo escribe los estatus

En las 32 franquicias había **431 registros**. El campo `status` trae dos cosas distintas
según el tipo de reporte:

**a) Una designación** (409 registros):

| `status` | Cuántos | Qué significa | Ejemplo de `description` |
|---|---:|---|---|
| `I.L.` | 239 | Reserva de lesionados | `I.L. - Knee - ACL` · `I.L. - Back` |
| `Sidelined` | 83 | Fuera del partido, o inactivo por decisión técnica | `Knee - Out for Week 13 vs. Houston. Expected Return - Week 14` · `Coach's Decision - Inactive for Week 13 at L.A. Rams` |
| `Questionable` | 40 | Dudoso | `Shoulder - Limited Practice on Friday. Questionable for Week 13 at Pittsburgh` |
| `PUP` | 13 | No apto físicamente | `Ankle - Physically Unable to Perform. Expected Return - Week 15` |
| `NFI` | 6 | Lesión fuera del futbol | `Knee - NFI-R for Week 14 vs. Tennessee` |

**b) La zona del cuerpo, en lugar de la designación** (22 registros): son los **inactivos del
día del partido**. El proveedor mete la parte del cuerpo en `status` y la designación en
`description`:

| `status` | `description` |
|---|---|
| `Ankle` | `Inactive for Week 13 vs. Philadelphia` |
| `Knee - MCL` | `Inactive for Week 13 at Tampa Bay` |
| `Shoulder - AC Joint` | `Inactive for Week 13 vs. Green Bay` |

Zonas vistas en `status`: Ankle, Hamstring, Knee, Back, Shoulder, Foot, Neck, Quadriceps,
Concussion, Groin, Ribs, Illness, Thigh, Biceps, Elbow, Knee - Meniscus, Knee - MCL,
Shoulder - AC Joint.

**Consecuencia:** la traducción **no puede fiarse de `status` sola**. Hay que leer la
`description` por partes, como `nfl-texto.ts` hace con las anotaciones.

### La gramática de `description`

Se ve consistente y se puede leer por piezas separadas por ` - ` y `. `:

```
[zona] [- subzona] - [práctica. ] <designación> for Week N <vs.|at> <rival>[. Expected Return - Week M]
I.L. - <zona> [- subzona]
[zona] - Physically Unable to Perform[. Expected Return - Week M]
<zona> - NFI-R for Week N <vs.|at> <rival>
Coach's Decision - Inactive for Week N <vs.|at> <rival>
```

| Pieza | Valores vistos |
|---|---|
| Designación | `Out`, `Questionable`, `Inactive`, `NFI-R`, `Physically Unable to Perform`, `I.L.` |
| Práctica | `Full Practice on Friday`, `Limited Practice on Friday`, `Limited Practice on Saturday` |
| Motivo no físico | `Coach's Decision` (64), `Personal` (2), `Undisclosed` (5) |
| Zonas (prefijo) | Knee 19, Ankle 10, Hamstring 7, Shoulder 5, Concussion 4, Calf 4, Neck 3, Hip 2, Quadriceps 2, Toe 2, y una vez: Lower Leg, Back, Illness, Hand, Head, Foot, Finger, Leg, Elbow, Forearm, Pectoral |
| Subzonas | `ACL`, `MCL`, `Meniscus`, `AC Joint` |
| Rival | nombre corto de la ciudad: `Houston`, `L.A. Rams`, `L.A. Chargers`, `Tampa Bay` |
| Regreso | `Expected Return - Week N` (20 registros lo traen) |

**Trampas del texto:**
- **Entidades HTML sin decodificar:** `Coach&apos;s Decision` (64 registros). Hay que
  decodificar antes de leer.
- **Dos registros de 2021** en Washington (`Knee`, sin semana ni rival, de jugadores que ya no
  están en el equipo). Basura vieja del proveedor: se descarta todo lo anterior al arranque de
  la temporada.

### Traducción propuesta (para el paso 3, no se escribe todavía)

| Inglés | Español |
|---|---|
| Out · Sidelined | Fuera |
| Questionable | En duda |
| Doubtful (sin verificar) | Difícil que juegue |
| Inactive | Inactivo |
| I.L. | Lista de lesionados |
| Physically Unable to Perform · PUP | No apto físicamente |
| NFI-R · NFI | Lesión ajena al futbol |
| Coach's Decision | Decisión técnica |
| Personal | Motivos personales |
| Undisclosed | Sin revelar |
| Limited / Full Practice on Friday | Entrenó limitado / completo el viernes |
| Expected Return - Week 14 | Vuelve en la semana 14 |

Las zonas del cuerpo ya están casi todas en `PARTES` de `packages/reglas/src/previa.ts`
(rodilla, tobillo, isquiotibial…). Faltarían: Concussion → conmoción, Quadriceps → cuádriceps,
Lower Leg → pierna, Biceps → bíceps, Forearm → antebrazo, Pectoral → pectoral,
Finger → dedo, Illness → enfermedad, y las subzonas ACL → ligamento cruzado anterior,
MCL → ligamento colateral medial, Meniscus → menisco, AC Joint → articulación
acromioclavicular. Lo que no se reconozca se deja como llegó.

## 4. Qué mezcla una respuesta

La respuesta de un equipo **no es la lista de bajas de su próximo partido**. Trae al mismo
tiempo:

| Qué | Semana en el texto | Ejemplo |
|---|---|---|
| Reserva de lesionados, PUP sin semana | ninguna (247 registros) | `I.L. - Calf`, fechado el 14 de noviembre |
| El partido que **ya se jugó** | 13 (133) | `Inactive for Week 13 vs. Cincinnati`, con el partido en FT |
| El **siguiente** partido | 14 (50) | `Questionable for Week 14 at Philadelphia` |
| Uno más adelante | 15 (1) | `Expected Return - Week 15` |

Y los equipos que ya jugaron siguen trayendo su «Questionable for Week 13» después del
final: el proveedor no los limpia al terminar el partido.

**Por eso colgarlas del partido pide una regla**, que irá en `packages/reglas` con sus
pruebas cuando toque:

1. Entra lo que diga `Week N` con la N de la jornada del partido **y** el rival correcto
   (`vs.` = local, `at` = visitante, con el nombre corto de la ciudad).
2. Entra lo que no tenga semana (lista de lesionados, PUP) solo si su `date` es de esta
   temporada; se enseña aparte, como «fuera por tiempo», o no se enseña (decisión del
   artefacto).
3. Se descarta lo de otra semana y lo anterior a la temporada.

## 5. Cada cuánto se actualiza

Lo que se pudo ver con una sola foto:

| Fecha de `date` | Registros | Qué fue |
|---|---:|---|
| 2 de octubre | 90 | La carga inicial de la reserva de lesionados |
| 30 nov – 2 dic | 44 | Las designaciones del inicio de semana (NFI-R, I.L.) |
| 3 y 4 dic (jue y vie) | 49 | **El reporte oficial del viernes**: Out / Questionable con práctica |
| 5 dic (sáb) | 16 | Ajustes del sábado |
| 6 dic (dom) | 126 | **Los inactivos del día del partido**, todos ya cargados a las 05:43 UTC del lunes |

- **Sí sigue el ritmo de la liga:** reporte del viernes, ajustes del sábado e inactivos del
  domingo, el mismo día.
- **Cuánto tarda en reflejar un cambio, en horas, queda sin verificar.** `date` no trae hora
  y una foto no mide retraso. Para saberlo hay que muestrear durante una ventana real: los
  inactivos se anuncian 90 minutos antes de la patada. La próxima es el jueves por la noche de
  la semana 14.
- Hay registros con fecha vieja que siguen vigentes (la lista de lesionados de octubre): la
  fecha es del último cambio, no de la última revisión.

## 6. El hueco: cuatro equipos vacíos

**Jaguars (2), Patriots (3), Giants (4) y Raiders (1) devolvieron 0 registros**, dos veces
seguidas y sin error. No es que no tengan lesionados: el mismo minuto, ESPN listaba a los
cuatro con bajas reales:

| Equipo | API-Sports | ESPN (fuera · en duda · lista de lesionados) |
|---|---:|---|
| Jaguars | 0 | 7 · 3 · 3 |
| Patriots | 0 | 6 · 0 · 2 |
| Giants | 0 | 6 · 1 · 3 |
| Raiders | 0 | 5 · 2 · 2 |

**El hueco rota.** Ocho horas después (13:45 UTC) se volvieron a pedir las 32: Patriots y
Giants ya traían 15 y 21 registros, Jaguars y Raiders seguían en cero, y ahora **Cowboys,
Chargers y Rams** (que en la mañana traían 13, 17 y 22) llegaron vacíos. No es un equipo
roto: es el proveedor que a ratos contesta vacío. Por eso **una respuesta vacía nunca
sustituye a una con datos**: se guarda la última con datos y se reintenta en la siguiente
corrida. Antes de construir conviene volver a pedirlos otro día. Si el hueco sigue, hay
tres salidas, a decidir:

- **Enseñar el bloque solo cuando haya datos** y, si un lado viene vacío, no pintar nada de
  ese lado (que no parezca «sin bajas»).
- **Completar con ESPN** (`site.api.espn.com/apis/site/v2/sports/football/nfl/injuries`):
  estatus limpio (`Out`, `Questionable`, `Injured Reserve`), fecha con hora y minuto, y
  comentario redactado. Pero la respuesta de la liga pesa **8.8 MB**, corta en 25 registros
  por equipo, la mayoría son notas de jugadores activos (533 de 800), y hoy ESPN solo está
  aprobado como segunda fuente de horarios. Usarlo para bajas sería ampliar esa decisión.
- **Avisar al proveedor** y esperar.

## 7. Cuánto cuesta

Una petición por equipo, sin forma de agrupar. Una semana normal tiene 14 a 16 partidos; el
domingo, unos 12 (24 equipos).

| Estrategia | Peticiones por semana | Por día pico |
|---|---:|---:|
| **A. Por partido:** cada equipo a 24 h y otra a 75 min de la patada (tras los inactivos) | ~60 | ~48 el domingo |
| B. Barrido diario de las 32, más la de 75 min | ~280 | ~56 el domingo |
| C. Barrido cada 6 h (con la corrida completa) | ~900 | 128 |

Contra un cupo de **7,500 al día** y un domingo que ya gasta **~1,100 en detalle**, la
estrategia A suma un 5 % al día más caro. Hasta la C cabría, pero no aporta: los cambios
llegan en tres momentos conocidos (viernes, sábado y 90 minutos antes del partido).

**Recomendación:** la A. Encaja con la corrida de cada 5 minutos, que ya sabe cuándo empieza
cada partido, y con lo que ESTADO.md ya pedía («a menos de 24 horas y otra vez cerca del
inicio»).

## 8. Lo que no se usa

- **`team.logo`**: es el logotipo del club. Nunca (CLAUDE.md, «Nunca»).
- **`player.image`**: la foto de un jugador no es escudo, pero tampoco está decidida, y el
  diseño de la v2 no enseña fotos de jugadores. Fuera hasta que se decida otra cosa.

## 9. Un hallazgo de paso: el medidor

`/status` dijo 265 peticiones del día **antes y después** de esta medición, mientras la
cabecera `X-Ratelimit-Requests-Remaining` de una petición intermedia ya decía 7,198 libres
(302 gastadas). **`/status` va atrasado**; la cabecera es la cifra fresca. El medidor del panel
(`consumo.ts`) lee `/status`: conviene saber que su número puede quedarse corto unos minutos.
Cuánto se atrasa, sin verificar.
