# La LFA en Jaffett23 · paso 1: viabilidad

Paso 1 (descubrimiento y viabilidad) de un tema nuevo que Braulio abrió el 9 de diciembre de
2026: llevar la **Liga de Fútbol Americano Profesional de México (LFA)** a la quiniela, a
Último en pie y a Fantasy, con lo que hace falta de datos y de marca. **Sin código ni
migraciones**: solo lecturas, mediciones y opciones. Nada de esto avanza al paso 2 hasta que
Braulio valide las decisiones de la §9.

Gasto de la medición: **una** petición al cupo de la NFL en API-Sports (`/leagues`), cero del
futbol, tres lecturas públicas de ESPN y dos de TheSportsDB.

---

## 1. Resumen en cinco líneas

1. **La quiniela de la LFA es viable para el arranque de 2027** (27 de febrero, sin verificar
   en la fuente primaria) y cubre justo el hueco que deja la NFL después del Super Bowl.
2. **Ningún proveedor que ya pagamos trae la LFA.** API-Sports solo tiene NFL y NCAA; ESPN la
   transmite pero no la publica en su API. Los datos salen de la propia liga o se cargan a mano.
3. **Último en pie funciona, pero la regla de la casa no encaja tal cual**: con 10 equipos y
   ~9 semanas, «no repetir equipo» obliga a elegir a casi todos y 5 vidas sobran. Hay que
   decidir una variante (§5).
4. **Fantasy de la LFA no es viable en 2027** sin un acuerdo de datos con la liga: pide
   cifras por jugador y partido que hoy nadie entrega de forma fiable, y un Fantasy de
   americano que todavía no existe ni para la NFL.
5. **Marca:** se puede hacer igual que con la NFL (nombres en texto, prenda propia, sin
   logotipos, sin «oficial»). Y hay una oportunidad real de **alianza con la liga**, que
   resolvería datos y marca a la vez.

---

## 2. La liga hoy

| | |
|---|---|
| Temporada 2026 (la 10.ª jugada) | 7 equipos, 6 partidos cada uno, 9 abr – 23 may; semifinales 30 may; **Tazón México IX** el 7 jun en Chihuahua: Caudillos 24, Osos 12 |
| Temporada 2027 | **10 equipos** (3 de expansión). Arranque anunciado: **27 de febrero de 2027** (Mediotiempo; la nota no se pudo abrir, se tomó del buscador · sin verificar). Final: Tazón México X. **Calendario sin publicar** |
| Los 10 de 2027 | Caudillos (Chihuahua) · Osos (Monterrey) · Dinos (Saltillo) · Reyes (Jalisco) · Gallos Negros (Querétaro) · Mexicas (CDMX) · Raptors (Naucalpan) · **Toros** (Edomex, estadio por definir) · **Makos** (Cancún) · **Panteras** (CDMX, estadio por definir) |
| Draft 2027 | 7 de diciembre de 2026 · hasta 16 extranjeros por plantilla |
| Dinero | Global Sports Capital Partners, socio mayoritario desde fines de 2025: >100 MDD en 7 años (con los dueños) |
| Transmisión | ESPN / Disney+ en México y Latinoamérica (exclusiva); Telemundo y Peacock en EE. UU. |
| Patrocinio de nombre | «LFA Finsus» (fintech). **Antes fue «LFA Caliente»**, una casa de apuestas (§7) |
| Reglas | Las de la NFL, según la liga. Diferencias finas (prórroga, tiempo) **sin verificar** contra su reglamento |

**Historia de inestabilidad, que importa para el producto.** 2020 se suspendió en la semana 5;
2021 se canceló; al menos ocho franquicias han desaparecido o se han mudado (Mayas,
Artilleros, Condors, Galgos, Jefes, Reds, Arcángeles…). En 2026 Arcángeles quedó fuera por un
conflicto con la directiva y Galgos anunció su regreso y no jugó. Es una liga en su etapa
«2.0», con dinero nuevo, pero **cambiar de equipos de una temporada a otra es normal aquí**.

**Lo que se midió de 2026** (15 de los 21 partidos de la fase regular, por TheSportsDB):
42.9 puntos por partido (la NFL ronda 44), local gana el 60 %, y diferencias grandes
(52-6, 33-3, 21-0). **Poca paridad**: el favorito gana mucho. Eso hace a la quiniela
más fácil de acertar en el ganador y a Último en pie demasiado fácil (§5).

---

## 3. Los datos: quién los tiene

| Fuente | ¿Tiene la LFA? | Lo que se comprobó |
|---|---|---|
| **API-Sports americano** (ya pagado) | **No** | `GET /leagues` hoy: solo `1 NFL` y `2 NCAA` |
| **API-Sports futbol** | No | No es su deporte |
| **ESPN** (segunda fuente de horarios) | **No en su API** | `sports.core.api.espn.com/v2/sports/football/leagues` lista solo CFL, NCAA, NFL, UFL y XFL. La transmite, pero no la publica como liga |
| **stats.lfa.mx** (oficial) | **Sí** | Calendario 2026, jugadores por equipo (`?teamAbbr=CAU`…), cifras de todas las temporadas desde 2016. Es un WordPress con datos que su propia página pide por JSON. **No es una API pública**: no tiene términos de uso para terceros ni documentación. No se exploró más allá de su portada |
| **site.lfa.mx** | Parcial | Noticias con RSS, equipos, **reporte semanal de lesionados**, reglamento en PDF |
| **TheSportsDB** | Sí (liga 5921) | Resultados 2026 con hora y semana. Comunitario: lo llena gente, sin en vivo, con retraso, sin cifras por jugador. Sirve como **cotejo**, no como fuente |

**Conclusión:** para la LFA no hay un «proveedor» como el de las otras ligas. Las tres
maneras de alimentar la base son:

- **D-A · Acuerdo de datos con la LFA** (recomendada a mediano plazo). La liga ya produce
  calendario, marcadores y cifras por jugador. Un permiso escrito para leer su feed (o un
  archivo que publiquen) resolvería quiniela, en vivo, Pronos y algún día Fantasy.
  Riesgo: depende de que contesten y del tiempo; con 11 semanas para el arranque, no se
  puede contar con él para el 27 de febrero.
- **D-B · Carga desde el panel** (recomendada para arrancar). Con 10 equipos son **5 partidos
  por semana**, uno o dos días. Cargar el calendario una vez y los cinco marcadores finales
  cada fin de semana es trabajo de minutos. La base ya sabe vivir con filas cargadas a mano
  (050) y el panel ya **corrige** marcador y hora con candado; lo que falta es **crear**
  jornadas y partidos desde el panel (hoy la final de la Liga MX se metió con SQL) y una
  pantalla de «marcador final» rápida. Sin en vivo minuto a minuto.
- **D-C · Leer stats.lfa.mx sin permiso** (no recomendada). Técnicamente posible, pero es
  tomar datos de un tercero sin acuerdo, se rompe al primer rediseño de su WordPress, y
  pone en riesgo justo la relación que conviene construir (D-A).

TheSportsDB queda como cotejo automático de los marcadores cargados a mano (aviso al panel
si no coinciden), por el plan comunitario de pago (~US$9 al mes · precio sin verificar).

**Costo en cupo:** cero. La LFA no gasta nada de las 7,500 diarias de API-Sports.

---

## 4. La quiniela

**Encaja sin cambiar ninguna regla.** Es americano, y la casa ya califica americano:
+1 puntos del local, +1 del visitante, +1 resultado, cierre a la hora de inicio, empate
prácticamente imposible. `deportes.americano` ya existe (marcador hasta 100).

Lo que hace falta, en orden:

1. **Una fila en `ligas`** (`lfa`, deporte americano, país MX, modalidades a decidir,
   agrupación por semana) y su lugar en el orden de Inicio (`ordenarPorCierre` lo resuelve solo).
2. **Los 10 equipos en `equipos`** con su prenda: casco con dos colores y patrón, como la
   NFL. Hay que curar los colores a mano (no vienen de ningún proveedor) y **no copiar
   cascos ni escudos**.
3. **La entrada de datos** según D-A o D-B.
4. **Pronos.** Aquí está la diferencia de fondo: Pronos en la NFL usa la línea del mercado
   como ancla, y **para la LFA no hay línea en ninguna fuente que usemos** (y no se debe ir
   a buscar a una casa). Opciones: un rating tipo Elo con la historia 2016–2026 (~300
   partidos en stats.lfa.mx y TheSportsDB) que alimente el modelo de `pronos-nfl.ts` (7 y 3
   por paquete, que ya funciona). Con 3 equipos nuevos y plantillas que cambian mucho, la
   primera semana será a ciegas: Pronos arrancaría con «todos iguales más ventaja de local» y
   aprendería semana a semana. Hay que decidir si Pronos juega la LFA desde la semana 1 o
   desde la 3.
5. **Avisos, noticias y widgets:** salen solos al existir la liga. Noticias: el RSS de
   site.lfa.mx en `noticias_fuentes`, con el filtro de apuestas de siempre.
6. **Sitio:** `/quiniela-lfa` en `ligas-publicas.ts`, para que Google la encuentre.
7. **Legal:** sumar «LFA» a la lista de marcas de terceros de los términos (`packages/legal`,
   §marcas). Es un cambio **menor**: no obliga a reaceptar.

**Calendario de trabajo:** el 27 de febrero queda a 11 semanas. Lo de los puntos 1–7 cabe
en OTA (nada nativo) y no compite con la compilación 2.1.0. Lo que no depende de nosotros es
**el calendario de la liga**: sin él no se carga nada.

**Ventaja de producto:** el Super Bowl LXI es en febrero de 2027 (fecha sin verificar). La LFA
arranca dos o tres semanas después y termina en junio: **quien vino por la NFL tiene
americano los meses que hoy no tiene nada**.

---

## 5. Último en pie

Funciona mecánicamente (elegir un ganador por semana, un equipo por edición), pero con 10
equipos y una temporada corta la regla de la casa se comporta distinto:

- **Formato 2027 sin publicar.** Si es una vuelta completa son 9 semanas; con «no repetir
  equipo» hay que **usar 9 de los 10 equipos**, o sea, casi todos, incluidos los peores. El
  juego se vuelve «en qué semana me toca gastar a los malos».
- **Con 5 vidas en ~9 semanas casi nadie cae.** El favorito gana mucho (§2) y la mayoría
  llegaría al final con 3–4 vidas; el podio se decidiría por la diferencia de puntos.
- **Una semana impar** (descansos) dejaría menos opciones.
- **Una edición por temporada**, como la NFL.

Variantes para decidir (es regla del negocio, no se cambia sin preguntar):

- **U-1 · Igual que todas (5 vidas, sin repetir).** Cero código nuevo. El juego es flojo.
- **U-2 · Vidas por liga: 2 en la LFA** (recomendada). Mismo «no repetir», pero con margen
  real de caída. Necesita que las vidas dejen de ser un número fijo y sean un campo de la
  liga o de la edición (cambio de base pequeño y una línea en `ultimo-en-pie.ts`).
- **U-3 · Sin Último en pie en la LFA** el primer año, y decidir con el formato real a la vista.

Si el formato publicado trae menos de 7 semanas, recomiendo U-3.

---

## 6. Fantasy

**No es viable para 2027**, por tres razones que se suman:

1. **No hay cifras por jugador y partido de forma fiable.** stats.lfa.mx las tiene, pero sin
   permiso de uso, sin en vivo y sin saber a qué hora del lunes quedan completas.
2. **El Fantasy de la casa es de futbol.** `packages/reglas/src/fantasy.ts` trabaja con
   portero, defensas, medios y delanteros. Un Fantasy de americano (QB, RB, WR, TE, K,
   defensa) es un juego distinto: posiciones, puntuación, precios y pantallas nuevas. Lo
   lógico es construirlo **primero para la NFL** (temporada de septiembre de 2027, con datos
   de API-Sports que ya llegan en vivo, medido el 8 de diciembre) y luego llevarlo a la LFA.
3. **Plantillas inestables:** 16 extranjeros por equipo, altas a media temporada y 3
   franquicias nuevas. Poner precio con historia es casi imposible el primer año.

Opciones: **F-1** posponer a 2028 con acuerdo de datos (recomendada); **F-2** Fantasy de la
NFL en 2027 y la LFA heredándolo en 2028; **F-3** hacerlo en 2027 con carga manual de cifras
(no recomendada: decenas de jugadores por semana a mano, y un error cambia tablas).

---

## 7. Uso de marca

**Lo que ya decide la casa y aplica igual:** nunca logotipos de liga ni escudos de club; la
identidad de un equipo es su prenda (casco con dos colores y un patrón). Los nombres de la
liga y de los equipos se escriben en texto para identificar de qué partido se trata, como
hoy con la NFL y la Liga MX, y los términos dicen que son de sus titulares y que Jaffett23 no
está afiliado.

Lo propio de la LFA:

- **Sin el nombre del patrocinador.** La liga se llama «LFA», no «LFA Finsus»; el Tazón,
  «Tazón México», sin marca comercial. Y **ojo con «LFA Caliente»**: Caliente es una casa de
  apuestas y fue patrocinador de nombre. Nunca puede aparecer, tampoco en noticias viejas ni
  nombres de estadio o del Tazón. El filtro de noticias tendría que sumar ese nombre.
- **Sin «oficial», sin «la quiniela de la LFA».** «Quiniela LFA» o «quiniela de la LFA» como
  descripción está en la misma línea que «quiniela NFL»; cualquier cosa que sugiera aval
  queda fuera sin permiso.
- **Colores:** los colores de un equipo no son su escudo; se usan en la prenda como en la NFL.
  Los patrones de casco se eligen de nuestro catálogo, no se copia el diseño real.
- **Registro:** quién es titular de «LFA» y de cada equipo en el IMPI **no se pudo verificar**
  (Marcanet no contesta a búsquedas automáticas). Vale una consulta en Marcanet, clase 41,
  antes de publicar la página `/quiniela-lfa`.
- **Lo legal de fondo no cambia:** sin costo, sin apuestas, sin premios.

**La oportunidad: alianza con la liga.** La LFA tiene dinero nuevo, quiere audiencia, y no
tiene un juego de predicción propio a la vista. Una alianza le daría a Jaffett23 datos
oficiales (D-A), permiso de marca (logos incluidos si un día se decidiera, que hoy está
prohibido por regla de la casa) y promoción en sus transmisiones; a la liga, un juego
gratuito que engancha a su gente. **Condiciones que la casa no puede ceder:** nada de
premios, nada de patrocinador de apuestas en la app, y la regla «Pronos no ve ni enseña
momios». Antes de escribirles, hay que tener claro qué se ofrece (§9, D5).

---

## 8. El resumen por pieza

| | Viable 2027 | Datos | Código nuevo | Riesgo |
|---|---|---|---|---|
| Quiniela | **Sí** | Panel (D-B) + cotejo | Panel crear/cargar, fila de liga, 10 prendas, página del sitio | Bajo: la liga cambia equipos o fechas |
| Pronos en la LFA | Sí, más débil | Historia propia | Rating Elo de la LFA para el modelo de americano | Medio: sin línea, semana 1 a ciegas |
| Último en pie | Sí, con variante | Lo mismo | Vidas por liga (U-2) | Medio: regla de casa |
| Fantasy | **No** (2028) | Requiere acuerdo | Fantasy de americano completo | Alto |
| En vivo / Live Activity | Solo final, sin minuto | Panel | Nada | Bajo |
| Marca | Sí, como la NFL | — | Términos (menor), filtro de noticias | Bajo; alianza = oportunidad |

---

## 9. Decisiones que necesito de Braulio

- **D1 · ¿Entra la LFA?** Quiniela en la temporada 2027 desde la semana 1. *Recomiendo sí.*
- **D2 · Datos para arrancar:** D-B (panel) con cotejo de TheSportsDB, mientras se busca
  D-A. *Recomiendo D-B ya + D-A en paralelo.* D-C, no.
- **D3 · Último en pie:** U-1 (5 vidas), **U-2 (2 vidas, recomendada)** o U-3 (sin UeP el
  primer año). Final cuando la liga publique su formato.
- **D4 · Fantasy:** F-1 (2028 con acuerdo, recomendada), F-2 (primero NFL 2027) o F-3.
- **D5 · Alianza:** ¿escribirle a la LFA? Si sí, en el paso 2 preparo una propuesta de una
  página (qué pedimos: calendario y marcadores en un archivo o feed, permiso de nombres;
  qué ofrecemos: juego gratuito, sin apuestas, con su audiencia) para que la mande Braulio.
- **D6 · Pronos en la LFA:** desde la semana 1 con ventaja de local y Elo histórico, o desde
  la semana 3. *Recomiendo la 1, anunciando que aprende.*
- **D7 · Lugar en la app:** liga nueva visible para todos (orden por cierre, como las demás)
  o solo para quien la elija. *Recomiendo visible para quien tenga la NFL entre sus ligas,
  y oculta del resto hasta que la busquen.* Esto se diseña en el paso 2.

Si estas se validan, el **paso 2** es: el artefacto con 3 variantes de lo que es nuevo de
cara a la gente (la tarjeta de la LFA en Inicio con equipos nuevos y su prenda, y el bloque
de Último en pie con menos vidas si va U-2), más la propuesta a la liga si D5 es sí.

---

## Fuentes

- [LFA 2027 · Wikipedia](https://es.wikipedia.org/wiki/LFA_2027)
- [2026 LFA season · Wikipedia](https://en.wikipedia.org/wiki/2026_LFA_season)
- [Liga de Fútbol Americano Profesional · Wikipedia](https://en.wikipedia.org/wiki/Liga_de_F%C3%BAtbol_Americano_Profesional)
- [LFA celebra su Draft de cara a 2027 · Excélsior](https://www.excelsior.com.mx/deportes/lfa-celebra-draft-cara-temporada-historica-2027)
- [¿Cuándo inicia la temporada 2027 de la LFA? · Mediotiempo](https://www.mediotiempo.com/futbol-americano/lfa-cuando-inicia-temporada-2027-de-liga-futbol-americano-profesional-de-mexico) (no abrió: 403)
- [Caudillos campeones del Tazón México IX · Récord](https://www.record.com.mx/historia/caudillos-de-chihuahua-campeones-lfa-2026-vencen-a-osos-de-monterrey-en-tazon-mexico-ix-2026060807001386205)
- [GSCP invierte en la LFA · SportBusiness](https://onthemoney.sportbusiness.com/2025/12/us-fund-backs-mexicos-american-football-future/)
- [Sitio de la LFA](https://site.lfa.mx/) · [Estadísticas oficiales](https://stats.lfa.mx/)
- API-Sports `GET /leagues` (americano) y ESPN `sports.core.api.espn.com/v2/sports/football/leagues`, consultadas el 9 de diciembre de 2026
- TheSportsDB, liga 5921, temporada 2026
