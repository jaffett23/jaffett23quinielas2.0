# Etapa 1 · Paso 1 — Decisiones de alcance y reglas de negocio

Estado: **validado el 28 de noviembre de 2026**. Fuente: respuestas de descubrimiento del 27 y 28 de
noviembre de 2026 y revisión de la v1 (repositorio `jaffett23/jaffett23` y base
`quinielas.jaffett23`).

## 1. Qué es la v1 hoy

| Capa | Cómo está hecha |
|---|---|
| Web | Next.js 16 + React 19 + Tailwind 4 en Vercel. Es el producto completo. |
| iPhone | Cáscara nativa en Swift que envuelve la web, más Live Activities. Se compila en un Mac de GitHub Actions y se sube a TestFlight. |
| Android | TWA (la web empaquetada), paquete `com.jaffett23.app`. |
| Datos | Supabase (Postgres 17), 34 tablas con RLS, 74 migraciones. |
| Datos deportivos | API pública de ESPN, sin contrato. |
| Usuarios | 29 registrados, 12 activos en 30 días, todos por correo. |

Consecuencias para la v2:

- La v1 **no usa Expo**. El límite de unas 15 compilaciones al mes viene del cupo gratuito
  de minutos de Mac en GitHub Actions (cada compilación de iOS gasta cerca de 100 minutos
  del cupo).
- Apple ya clasificó la app como 18+ con "Gambling: Sí" (por mostrar la línea del mercado)
  y "Contests: Frequent". En esa revisión se declaró que la app es "solo rankings, sin
  premios". La v2 agrega moneda virtual y recompensas, así que esa declaración habrá que
  actualizarla en la revisión de la v2.

## 2. Alcance y fecha

- **Opción elegida: (b)**, todo el alcance de Fase 1, con fecha realista de fines de
  febrero o marzo de 2027.
- La v2 **reemplaza** a la v1 en las mismas fichas de tienda (mismo identificador).
- Web: aplicación completa con paridad con la app, más landing de marketing, con código
  compartido.
- Idiomas de lanzamiento: español e inglés. Arquitectura lista para portugués, italiano
  y francés.
- Equipo: una persona, sin Mac, con dispositivos físicos iOS y Android.
- Edad mínima: 18+.

### Fase 1

| Área | Incluye |
|---|---|
| Modalidades | Quiniela y Survivor |
| Ligas (6) | NFL y Liga MX inscritas por default; LaLiga, Premier League, Serie A y Champions League habilitadas |
| Social | Ranking de país, grupos públicos y privados (máx. 100), amigos, Pozo Social |
| Rival de IA | Pronósticos propios, marcador Tú vs. IA, retos semanales, resumen post-jornada |
| Perfil | Blobatar vectorial, 30-40 accesorios, moneda virtual, tienda de accesorios |
| En Vivo | Marcador, minuto y eventos (goles, tarjetas); Noticias |
| Operación | Filtro automático de imágenes, panel de administración web, SDK de anuncios preparado |

### Fase 2

Fantasy, minijuegos, Wallet con dinero real, Retos 1v1, venta de moneda virtual, Ligue 1
y 5 ligas de América Latina, jugada a jugada con campo gráfico y curva de probabilidad.

## 3. Reglas de Quiniela

| Regla | Decisión |
|---|---|
| Puntos por partido | 1 por resultado + 1 por goles exactos del local + 1 por goles exactos del visitante. Máximo 3, sin bono. |
| Cierre | Cada partido cierra a su inicio (confirmado el 28 de noviembre). Editable hasta el cierre. |
| Alcance | Una quiniela por liga y jornada; cuenta en el ranking de país y en todos los grupos del usuario. |
| NFL | Mismas reglas. El marcador exacto da una insignia especial y una recompensa alta en moneda virtual. |
| Champions (eliminatorias) | Puntúa el marcador al final de la prórroga. Si deciden los penales, el punto de resultado lo gana quien dijo empate o quien dijo al que pasó; el empate exacto vale 3. |
| Cancelado | Se anula. |
| Pospuesto | Se puntúa cuando se juegue. |
| Desempate en tablas | Más marcadores exactos, luego más resultados acertados, luego quien envió antes. |
| Alta a media temporada | Empieza en cero. |

## 4. Reglas de Survivor

| Regla | Decisión |
|---|---|
| Vidas | 5 por temporada. Se pueden comprar más con moneda virtual. |
| Fallo | Empate o derrota del equipo elegido: pierde una vida. |
| Sin elección | Pierde una vida. |
| Repetición | No se repite equipo en la temporada. Si se agotan los equipos elegibles, se reinician. |
| Alcance | Una elección por liga y jornada, válida para la tabla general y todos los grupos. Quien entra tarde a un grupo llega con su historial y su estado. |
| Todos eliminados | No pasa nada; la tabla queda como terminó. |
| Ligas | Solo ligas regulares y NFL. Champions no tiene Survivor en Fase 1. |

Pendiente de definir en la etapa de gamificación: precio y tope de vidas compradas.

## 5. Grupos y Pozo Social

- Sin límite de grupos por usuario. Máximo 100 jugadores por grupo.
- El ranking de país no tiene límite y es independiente de los grupos.
- Pozo Social **en moneda virtual**: cada miembro aporta monedas y la app reparte por
  porcentajes al cierre. No se manejan montos en dinero (decidido en el Paso 3).
- La moneda comprada, cuando exista, sirve solo para cosméticos y vidas.
- Lanzamiento en América; la Unión Europea después.
- Ingresos por anuncios, venta de moneda y suscripción. El dinero real queda como
  exploración posterior.

## 6. Rival de IA

- Nombre y personaje **originales**, sin referencia a Claude. Se propondrán 3 nombres en
  la etapa de marca. "Claudini" queda como nombre de trabajo.
- Pronostica con un LLM real que recibe datos y momios cada jornada.
- Personalidad: nerd de estadística y chistoso. El personaje visual se diseña desde cero.
- Sus pronósticos se muestran **después del cierre** de cada partido.

## 7. Blobatar y moneda virtual

- Blobatar vectorial generado por código, con ADN fijo y accesorios editables.
- La moneda aún no tiene nombre; se propondrán 3 junto con el del rival de IA.
- En Fase 1 no se compra con dinero real ni se canjea por nada con valor.

## 8. Datos, logos y presupuesto

- Presupuesto operativo: 50-200 USD al mes, evaluando costo-beneficio.
- En Vivo de Fase 1: marcador, minuto y eventos.
- Momios: se muestran como "probabilidad de victoria", sin marcas de casas de apuestas.
- Noticias: agregación con enlace a la fuente.
- **Logos oficiales: no se usan en ninguna parte en el lanzamiento**, tampoco en En Vivo.
  Toda la app usa el sistema visual alternativo de equipos.

## 9. Cuenta, legal y tiendas

- Tras entrar con Google o Apple se piden solo fecha de nacimiento y país. No se pide
  teléfono.
- Cuentas de desarrollador: a nombre de persona física. Google Play exige 12 probadores
  durante 14 días en cuentas personales.
- Situación fiscal actual: sueldos y salarios. Hay disposición a constituir una persona
  moral para la Fase 2.
- Marca "Jaffett23" sin registrar ante el IMPI; hay que preverlo.
- Monetización: SDK de anuncios preparado; posible venta de moneda virtual más adelante.

## 10. Migración desde la v1

| Se conserva | Se regenera |
|---|---|
| Cuentas y contraseñas, perfiles, predicciones, puntajes, grupos y miembros, amistades, reconocimientos, favoritos, ligas por usuario | Tokens de push, Live Activities, bitácoras, contadores |

Si se evoluciona el mismo proyecto de Supabase o se crea uno nuevo se decide en la
Etapa 2.

## 11. Siguientes pasos de la Etapa 1

- Paso 2: comparativa de 3 proveedores de datos deportivos con costos para las 6 ligas.
- Paso 3: viabilidad legal, fiscal y de tiendas para Fase 1 y Fase 2.
