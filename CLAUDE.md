# Jaffett23 · v2

Quinielas deportivas: NFL, Liga MX, LaLiga, Premier League, Serie A y Champions League. Quien
juega predice el marcador exacto de cada partido y compite contra su país, sus amigos, sus
grupos y **Pronos**, el rival que llena sus quinielas con un modelo estadístico. **Sin costo,
sin apuestas y sin premios.**

La v2 es una reconstrucción completa: una app de Expo para iOS, Android y web, un sitio de
Next.js con el panel y las tareas programadas, y una base nueva de Supabase. **Reemplaza a la
v1 en las mismas fichas de tienda** (mismo identificador, `com.jaffett23.app`). El relevo se
hizo el 4 de diciembre de 2026; la 2.0.0 de iOS está en la App Store desde el 5 de diciembre y
la de Android espera su paso a producción en Google Play.

| | |
|---|---|
| Sitio y app web de la v2 | **https://jaffett23.com** (la app web en `/app`) · desde el relevo del 4 de diciembre de 2026 |
| La v1 | congelada en solo lectura desde el relevo · `beta.jaffett23.com` · Android sigue en Play con la 1.0.2 hasta que la v2 pase a producción |
| Repositorio de la v1 | `jaffett23/jaffett23` · solo referencia, no se edita desde aquí |
| Contacto | Braulio Robles · ayuda@jaffett23.com |

---

## Cómo se trabaja

- **Responde en español**, amplio y paso a paso. Nivel experto, sin descargos genéricos.
- **Verifica antes de afirmar.** Versiones, APIs y también lo que digan estos documentos. Lo
  que no se pudo comprobar se dice con esas palabras: «sin verificar».
- **Toda pantalla o componente nuevo se presenta primero como artefacto con tres variantes.**
  Braulio elige (o mezcla) y solo entonces se construye. El artefacto se guarda numerado en
  `docs/etapa-N/` y la decisión se escribe, con su fecha, en `docs/etapa-N/decisiones.md`.
  Una acción más dentro de una pantalla que ya existe no es pantalla nueva.
- **Corrige de más, no de menos.** Si una decisión envejece mal, se dice antes de construirla.
- **Las compilaciones son escasas.** Lo nativo se junta para una sola compilación; todo lo
  demás viaja por actualización (OTA). No se compila por un arreglo estético.
- **Se prueba en el navegador a 390 px antes de pedir una prueba en el teléfono**, con cuentas
  temporales que se borran al terminar. Lo que se probó y lo que no, se escribe.
- **Las reglas en la base se ensayan dentro de una transacción que se deshace.**
- **Ramas:** se trabaja sobre `main` (decidido por Braulio el 4 de diciembre de 2026). Vercel
  despliega producción desde ahí, y las tareas programadas solo corren en producción. Sin
  pull requests salvo que Braulio los pida.

## Stack

| Capa | Elección |
|---|---|
| App (iOS, Android y web) | Expo SDK 58 · React Native 0.88 · React 19.3 · Expo Router con rutas tipadas · React Compiler encendido · TypeScript 6 |
| Animación y gestos | Reanimated 4 · Gesture Handler 3 · react-native-svg |
| Datos en la app | Supabase JS · TanStack Query 5 |
| Sitio, panel y tareas | Next.js **16.4** (App Router; `proxy.ts`, no `middleware.ts`) · React 19.3 · CSS propio, **sin Tailwind** |
| Base | Supabase `jaffett23-v2` (`wsqazxvtfuopzsoalkyt`) · Postgres · RLS en todas las tablas · región `us-east-1` |
| Hosting | Vercel, proyecto `jaffett23-v2`, raíz `apps/sitio` · dos crons en `apps/sitio/vercel.json` |
| Datos deportivos | **API-Sports**, plan Pro: se paga por deporte, no por liga. Futbol y NFL son dos suscripciones con cupo separado (7,500 al día cada una) · ESPN solo como segunda fuente de horarios |
| Notificaciones | Servicio de push de Expo (APNs y FCM V1) |
| Actualizaciones | EAS Update · `runtimeVersion` por versión de la app · canales `preview` y `production` |
| Moderación de imágenes | OpenAI `omni-moderation`, desde la Edge Function `revisar-imagen` |
| Voz de Pronos | API de Claude desde el servidor, opcional: sin llave escribe con plantilla |
| Correo de incidencias | Resend |
| Node | 22.18 o más · las pruebas son `node --test` sobre TypeScript, sin compilar |

`apps/sitio/AGENTS.md` lo avisa y es verdad: **este Next.js no es el del entrenamiento.** Antes
de escribir algo del sitio se lee la guía que toque en `node_modules/next/dist/docs/`.

## Comandos

```bash
npm install                        # una vez, en la raíz · son workspaces de npm
npm test                           # reglas (122), ingesta (54) y legal (4)
node --test "apps/sitio/lib/**/*.test.ts"   # las 30 del sitio · no entran en `npm test`
npm run tipos                      # tsc en todos los paquetes
npm run web                        # la app en el navegador
npm run movil                      # la app para el teléfono (app de desarrollo)
npm run sitio                      # el sitio y el panel, en desarrollo
npm run app-web -w @jaffett23/sitio  # exporta la app a apps/sitio/public/app · lo hace solo el build
npm run ingesta -- --vivo          # lo mismo que la tarea de cada 5 minutos
npm run ingesta -- liga-mx --aplicar   # una liga
npm run apple-secreto              # el secreto de «Entrar con Apple» · caduca cada 6 meses
node scripts/tienda-apple.mjs      # las imágenes de la ficha de la App Store en marca/tienda-apple/
```

Publicar una actualización (OTA), desde `apps/movil`, **siempre con la versión actual de
`eas-cli`**:

```bash
NODE_USE_ENV_PROXY=1 EXPO_TOKEN=proxy-injected npx -y eas-cli@28 update --channel preview --environment preview --message "..." --non-interactive
```

Y después, antes de avisar, se comprueba que el paquete lleve la dirección de la base (debe
contestar 1 en cada plataforma):

```bash
grep -c -a wsqazxvtfuopzsoalkyt dist/_expo/static/js/ios/*.hbc
```

```bash
grep -c -a wsqazxvtfuopzsoalkyt dist/_expo/static/js/android/*.hbc
```

El iPhone de pruebas corre el canal `preview`; la prueba cerrada de Android, `production`.

**La versión de una OTA sale del entorno** (`apps/movil/app.config.js`): `app.json` dice 2.1.1
(la que estrena Coin, iOS 5 y Android 22), salvo que se diga otra con `VERSION_APP`. Una OTA de
`production` se publica **una vez por versión que siga en teléfonos**: sin nada llega a la 2.1.1,
y con `VERSION_APP=2.1.0` y `VERSION_APP=2.0.0` en la línea de la orden, a las anteriores. **El número de compilación
se lleva a mano** (`appVersionSource: local`): antes de cada compilación de tiendas se suben
`ios.buildNumber` y `android.versionCode` en `app.json`.

## Reglas del negocio · no cambiar sin preguntar

**Quiniela**

- **Puntuación:** +1 por los goles (o puntos) del local, +1 por los del visitante, +1 por el
  resultado. **Máximo 3 por partido, sin bono por marcador exacto**: el exacto es estadística
  y desempate.
- **Cierre: cada partido cierra a la hora de su inicio**, validado contra el reloj de
  **Postgres**. La v1 cerraba 5 minutos antes; aquí no. Se edita hasta el cierre.
- **Una predicción, muchos rankings.** Se guarda una vez por persona y partido; país, grupos
  y amigos son consultas sobre esa fila.
- **Eliminatorias:** puntúa el marcador al final de la prórroga. Si deciden los penales, el
  marcador puntuable es el empate; el punto de resultado lo gana quien dijo empate o quien
  dijo al que pasó, y el empate exacto vale 3.
- **Cancelado** se anula; **pospuesto** se puntúa cuando se juegue.
- **Desempate en tablas:** más exactos, luego más resultados acertados, luego quien envió antes.
- **Solo hay ranking por país.** No hay tabla por estado.
- **Un adelantado o un aplazado cuenta en su jornada oficial**, pero no la vuelve «en curso»:
  a más de 4 días de la mediana de su jornada va aparte, con su propio cierre.
- **Las ligas de Inicio se ordenan por el cierre más próximo** (`ordenarPorCierre`).

**Último en pie**

- 5 vidas por edición. Empate, derrota o no elegir cuestan una vida. No se repite equipo en la
  edición; si se agotan los elegibles, se abre un ciclo nuevo.
- **Ediciones:** dos por temporada en LaLiga, Premier y Serie A (jornadas 1–19 y 20–38), una
  en la NFL y una por torneo en la Liga MX. La Champions no tiene. Quien entra tarde juega de
  **espectador**, en lista aparte y sin podio, hasta la siguiente edición.
- **Una sola elección por jornada**, que vale para el país y para todos los grupos.
  **Decidido el 11 de diciembre de 2026, por construir** (`docs/etapa-6/decisiones.md` §7): un
  grupo se crea para una temporada (la en curso o la siguiente) y elige **elección general** (lo
  de arriba) o **propia** (una elección aparte por jornada, solo en ese grupo, sin Pronos y sin
  «De visita»). Con elección propia puede ser **Difícil**: nada se apaga, y repetir equipo cuesta
  una vida (el repetido no juega) y veta, la jornada siguiente, al favorito disponible según el
  proveedor, fijado al empezar el partido del repetido.
- **Vidas por grupo** (060, validado el 14 de diciembre de 2026, `docs/etapa-6/decisiones.md` §8):
  quien crea un grupo de Último en pie elige de 1 a 5 vidas (5 por omisión), con elección general
  o propia. Se cambian hasta el primer partido de la jornada de arranque y el cambio queda en
  Movimientos. En la general, el grupo cuenta lo que pierdes en el país desde su arranque, a partir
  de sus N. Los corazones de Coin solo cuentan en el país.
- Un aplazado anula la elección sin costo. Desempate: más vidas, luego diferencia de goles.
- **Abierto para todos desde el 4 de diciembre de 2026** (`funciones_activas`, clave
  `ultimo_en_pie`). Se cierra con un `update`. **Oficial es solo quien elige en la primera jornada de
  la edición, Pronos incluido** (087, 22 de diciembre de 2026: dejó sin efecto el arranque en cero de la
  043). Sin oficiales, «N de M en pie» cuenta a los espectadores.

**Chispas, Coin y el pozo**

- **Chispas y Coin son dos monedas distintas.**
- **Chispas:** para jugar. Se ganan jugando, no tienen valor, **no se compran, no se venden y
  no se canjean** (confirmado por Braulio el 4 de diciembre de 2026).
- **Coin:** la moneda de pago. Se compra y, hasta ahora, sirve solo para tres cosas: **corazones
  extra en Último en pie** (dos por temporada como mucho, de uno en uno), **cambios extra en
  Fantasy** (dos por jornada como mucho, 5 Coin cada uno) y **accesorios nuevos
  para tu avatar**, que se elegirán en su momento. Los accesorios de hoy son de Chispas y así
  se quedan. Coin nunca entra a un pozo ni a una cuota de grupo. **A la venta en
  iPhone desde el 30 de diciembre de 2026** (`funciones_activas`, clave `coin`); donde no se puede
  comprar (web, 2.0.0 y Android sin paquetes en Play) no se enseña a quien no tiene.
- **La moneda es un libro contable:** asientos inmutables con una llave que impide pagar dos
  veces. Un ajuste es un asiento nuevo, de ±1,000 como mucho, y el saldo nunca baja de cero.
- **Pozo Social:** solo en grupos de quiniela y por jornada. Cuota de 10 a 200 Chispas, de 10
  en 10. Reparto único: 60 · 30 · 10 con tres o más dentro, todo al primero con dos; con menos
  de dos se cancela y se devuelve. **Solo con Chispas ganadas: nunca Coin, nunca un
  equivalente en dinero.** La regla del reparto vive dos veces a propósito (la base paga,
  `packages/reglas/src/pozo.ts` enseña «si terminara ahora»): si cambia una, cambia la otra.
- Precios de accesorios: común 60, raro 250, épico 500. Los de logro no se compran. Un cambio
  de precio solo afecta a compras nuevas.

**Pronos**

- El marcador lo decide un modelo estadístico que maximiza los **puntos esperados** de la
  regla de la casa, no el marcador más probable. Un modelo de lenguaje solo escribe la razón y
  el resumen, con los hechos que se le pasan.
- Llena cuando faltan 48 horas o menos y **no cambia lo ya llenado**. Su marcador se ve cuando
  el partido empieza.
- **Compite igual que cualquiera** en tablas, grupos y podios. No cobra retos ni entra a pozos.
- **La línea del mercado es solo para Pronos y nunca sale a la app**: mediana entre casas, sin
  margen y sin guardar de qué casa es. Lo que sí se enseña es la probabilidad del proveedor,
  rotulada como tal.
- El duelo cuenta solo las jornadas cerradas que jugaron **los dos**.

**Grupos y personas**

- Máximo 100 por grupo, sin límite de grupos por persona. La liga y el juego de un grupo son
  fijos después de crearlo. Pronos está en todos; quien administra lo puede quitar del suyo.
- **Sacar a alguien tiene seis candados y los pone Postgres** (018): motivo obligatorio de
  cuatro, a la vista del grupo, podio protegido, «inactivo» comprobado, reclamo y veto.
- **No hay chat entre usuarios** (decidido el 4 de diciembre de 2026). Lo único que la gente
  escribe son nombres de usuario y de grupo, y lo único que sube, la imagen de un grupo.
- **Reportar y bloquear existen porque Apple los exige** (App Review 1.2). Un reporte abierto
  por objetivo y dos al día por cuenta. Los reportes se atienden en menos de 48 horas.
- Amistad mutua. Topes: 200 amigos, 20 solicitudes sin contestar y 10 al día.
- **Imagen de grupo:** se revisa **antes** de que nadie la vea; 3 fotos a la semana por grupo;
  con 3 rechazos en 7 días, esa cuenta no sube durante 7 días. Sin cámara: solo la galería.
- El usuario se cambia una vez cada 30 días; el país no se cambia desde la app. Borrar la
  cuenta tiene 14 días de gracia.
- **Solo mayores de 18**, calculado con la fecha de nacimiento.

**Avisos**

- Tope de **3 al día**; la última llamada y elegir en Último en pie salen aunque se haya
  llegado. Horario de **8:00 a 22:00** en la zona de cada quien. Siete interruptores, todos
  encendidos. En la notificación van solo cifras: la voz de Pronos se queda dentro de la app.
- El permiso se pide **la primera vez que se entra a la app en cada teléfono** (decidido el 18
  de diciembre de 2026, `docs/etapa-6/decisiones.md` §15), con una hoja propia antes del diálogo
  del sistema. Con «Ahora no», se vuelve a ofrecer al guardar una quiniela.

**Marketing** (`docs/etapa-6/decisiones.md` §14)

- **La red de una cuenta nueva se guarda con ella** (099, decidido el 29 de diciembre de 2026, §28): solo si
  nace en la web y desde el aviso v11; de las de antes no se sabe ni se deduce.
- **El conteo no lleva nombre** (080): `conteo_origen` guarda día, origen y número, nunca quién. El
  alta se suma una vez por cuenta (`perfiles_privado.origen_contado` dice que contó, no de dónde).
  Desde la 091, la web abierta en un teléfono Android va aparte (`web_android`).
- **Testers, amigos y familia** llevan etiqueta en el panel (098, 099) y **cuentan en todas las métricas**;
  solo `cuenta_interna` saca de ellas.
- **El aviso de Android** (`config.aviso_android`: `prueba` | `tienda` | `apagado`) pide el Gmail
  para la prueba cerrada; Braulio lo agrega a mano desde Panel › Android. Al pasar a `tienda`, las
  peticiones se borran solas.

**Legal**

- **Sin costo de entrada, sin apuestas y sin premios.** Lo que protege es que no haya premio,
  no que sea gratis (Ley Federal de Juegos y Sorteos).
- **Un cambio material de los términos obliga a reaceptar; uno menor, no.** Lo decide una
  fecha, `config.terminos_material_desde`, nunca un número de versión.
- Los textos legales viven en `packages/legal`, en español y en inglés; manda el español.

## Convenciones

- **Postgres decide, la app pregunta.** Cierres, puntos, vidas y monedas se validan en la
  base. La app no escribe ninguno directo: todo pasa por funciones.
- **La llave secreta de Supabase no sale del servidor.** La app y el panel llevan la publicable.
- **Una regla que se puede equivocar va en `packages/reglas`, pura y con su prueba.**
- **Ningún texto visible va escrito en el JSX.** En la app, `apps/movil/src/textos/es.ts` y
  `en.ts`, siempre los dos. En el sitio, los `*-textos.ts` de `apps/sitio/lib/`.
- **Los valores de diseño salen de `apps/movil/src/tema.ts`**: ningún color ni radio suelto.
- **Toda migración SQL es idempotente**, lleva en la cabecera qué se decidió y cuándo, y
  arranca con un guardián que aborta si se corre en el proyecto equivocado.
- **Una función que ya existe se reescribe en una migración nueva**, nunca editando la vieja.
- **Encender o apagar una mecánica es cambiar una fila** (`funciones_activas`, `config`,
  `retos_tipos`, `noticias_fuentes`), no publicar una versión. Para probar algo apagado en
  una sola cuenta está `funciones_cuentas` (094): solo enciende, y la lee `funcion_activa`.
- **Todo se guarda en UTC** y se muestra en la zona de quien mira.
- **Las decisiones viven en `docs/`**, con la fecha en que se validaron.
- Archivos, variables y comentarios **en español**.
- Cuando no se conocen los pronombres de alguien, se escribe sin género.

## Mapa

```
apps/movil/                la app de Expo · iOS, Android y la web de /app
  app.json · eas.json      identidad, permisos, canales · baseUrl "/app" para la web
  src/app/                 las rutas (Expo Router)
    _layout.tsx            fuentes, sesión, arranque y proveedores
    acceso.tsx · completar.tsx · legal/[cual].tsx      sin sesión
    (app)/_layout.tsx      las cinco pestañas · barra de abajo, o riel desde 900 px en la web
    (app)/index.tsx        Inicio · vivo · grupos · pronos · yo
    (app)/liga/[clave] · uep/[clave] · grupo/[id]      los interiores
  src/home · liga · uep · grupos · vivo · pronos · yo · amigos · persona · avisos
                           una carpeta por sección · cada una con su datos.ts (las lecturas)
  src/sesion/              la sesión, las acciones de acceso y «Actualizamos los términos»
  src/juegos/              los minijuegos · Último hilo · interruptor `minijuegos` (sin fila, encendido) · `uso.ts` cuenta partidas y tiempo (090) · `premio.ts` pide las 5 Chispas del día (093) · la pestaña «Juegos» es la ruta `pronos`
  src/ritmo/               quien llega: ¿Quién gana?, los pasos de Inicio y el primer recibo · interruptor `ritmo` (085)
  src/fuera/               widgets, Live Activities y la notificación fija de Android · 2.1.0
  src/marca/               el 23: el trazo, la pelota de la entrada y el arranque
  src/ui/                  las piezas compartidas · Vidrio, Boton, Blobatar, Prenda, BarraInferior…
  src/textos/              es.ts y en.ts · todos los textos de la app
  src/tema.ts              colores, radios, fuentes y resortes
apps/sitio/                Next.js · portada, páginas por liga, legales, panel y la tarea
  app/page.tsx             la portada
  app/[liga]/              /quiniela-nfl … /quiniela-champions-league · se juega de práctica
  app/terminos · privacidad · reglas · borrar-cuenta
  app/g/[codigo]/          el enlace de un grupo · la invitación y su tarjeta de WhatsApp (079)
  app/.well-known/         los archivos de asociación (enlaces universales y App Links, solo /g/*)
  app/panel/               el panel de administración · (dentro)/ exige rol y segundo factor
  app/api/cron/ingesta/    la única tarea programada · vivo cada 5 min, completo cada 6 h
  lib/                     textos, lecturas y las reglas puras del sitio, con pruebas
  proxy.ts                 /app en un teléfono va a la tienda (con la campaña del origen) · `?r=` cuenta la visita (080) · la puerta de /panel
  scripts/app-web.mjs      exporta la app a public/app antes de `next build`
packages/reglas/           las reglas puras · puntos, tablas, Último en pie, Pronos, pozo…
packages/ingesta/          API-Sports → base · detalle, noticias, Pronos, avisos, incidencias
packages/datos/            el cliente de Supabase y los tipos de la base
packages/legal/            términos, privacidad y reglas · español e inglés, versionados
supabase/migrations/       001 a 100, se aplican en orden
supabase/functions/        revisar-imagen · el filtro de la imagen de grupo
supabase/migracion-v1/     los seis pasos del relevo desde la v1 y su LEEME
scripts/                   apple-secreto.mjs · tienda-apple.mjs
marca/tienda-apple/        las imágenes y los textos de la ficha de la App Store
docs/etapa-1 … etapa-5/    los artefactos numerados y las decisiones de cada etapa
docs/proveedores/          qué se puede pedir a API-Sports y qué tiene ESPN
```

**Módulos puros, cada uno con su archivo de pruebas** (`packages/reglas/src/`):

| | |
|---|---|
| `calificacion.ts` | el motor de puntos, penales incluidos · lo describen las reglas, no al revés |
| `tabla.ts` | el orden de una tabla y su desempate |
| `ultimo-en-pie.ts` | qué cobra cada jornada, el desempate y qué se puede elegir |
| `marcas-uep.ts` | qué dice cada jornada pasada en el menú de Último en pie: ✓, −1 o nada |
| `grupo-uep.ts` | grupos de Último en pie: temporada para crear, elección propia, Difícil y el favorito vetado · gemelo de la 057 |
| `pronos.ts` · `pronos-futbol.ts` · `pronos-nfl.ts` | qué marcador maximiza los puntos esperados |
| `duelo.ts` | tú contra Pronos · solo las jornadas que jugaron los dos |
| `pozo.ts` | el reparto del pozo · gemelo de la función de la base |
| `postemporada-nfl.ts` | la siembra de la NFL con los desempates oficiales completos y la llave · simulador de postemporada |
| `fuerza.ts` · `simulacion-nfl.ts` | Fuerza 23 (el Elo propio) y las 10,000 temporadas: probabilidad de clasificar y «qué necesita tu equipo» |
| `simulador-nfl.ts` | el escenario del simulador (tú → tu quiniela → Fuerza 23), la siembra, la llave y el enlace `?e=` · lo usan la app y la web |
| `tabla-futbol.ts` · `fuerza-futbol.ts` · `eliminatorias-futbol.ts` · `simulacion-futbol.ts` | los simuladores de la Champions y la Liga MX: la tabla con sus desempates (idéntica a las 8 tablas reales de prueba), Fuerza 23 con empate, la llave con sus sorteos y la Liguilla con re-siembra, y las 10,000 vueltas |
| `piezas-extra.ts` · `blobatar-svg.ts` | las piezas que nacen en el panel (recolor o SVG saneado con lista cerrada) y el Blobatar como texto SVG para el panel · 078 |
| `campeones.ts` | quién corona (mínimos, Pronos en su lugar, desempate) y qué paso de la ceremonia toca · gemelo de la 063 |
| `previa.ts` | el titular de la previa a partir de los tres porcentajes del proveedor |
| `horas.ts` | «hora por confirmar» · tres o más partidos a la misma hora exacta |
| `orden-cierre.ts` | el orden de las ligas en Inicio |
| `origen.ts` | de qué red llega la gente (`?r=`, cookie `jf_origen`, una visita por origen y día, los rastreadores no cuentan, la campaña de la tienda) · gemelo de la 080 |
| `ritmo.ts` | en qué paso va quien llega (cuatro, ninguno espera al tiempo), cuándo insistir con los avisos y las filas alrededor de la tuya · los hechos los da `mi_ritmo` (085) |
| `ultimo-hilo.ts` | el minijuego Último hilo: la partida sale de una semilla y los toques, y `repiteHilo` la vuelve a jugar en el servidor · sin senos ni cosenos a propósito |
| `elenco-hilo.ts` | los rivales y el color de los hilos de Último hilo, para que no se confundan · solo adorno, no entra en la partida |
| `aviso-android.ts` | la franja de la prueba de Android en la app web: a quién, en qué paso y cuándo vuelve |
| `enlace-grupo.ts` | el enlace de un grupo (`jaffett23.com/g/<código>`), su esquema, el código que espera y la sigla |
| `favoritos.ts` | tus equipos en En vivo · el buscador con apodos, el tope por liga y qué partidos suben |
| `registro.ts` | las validaciones del registro |
| `blobatar.ts` · `accesorios.ts` | el ADN del Blobatar y el dibujo de las 42 piezas |
| `nfl-texto.ts` | las anotaciones de la NFL, del inglés al español por partes |
| `consumo.ts` | el medidor del cupo de API-Sports |

Y en el sitio (`apps/sitio/lib/`): `app-destino.ts` (a dónde manda `/app` según el aparato),
`ligas-publicas.ts` (títulos y descripciones de las páginas por liga), la hora del panel
(`deCampo`/`paraCampo`, Ciudad de México ↔ UTC) `panel-piezas.ts` (las piezas y el Blobatar en el panel), `panel-llegadas.ts` (de qué red llegó cada cuenta, 099 y 100), `panel-embudo.ts` («Quien llega»: juega y vuelve, semanas y pasos, a partir de `admin_embudo()`, 085), `panel-minijuegos.ts` (cuánta gente juega y cuánto tiempo, `admin_minijuegos()`, 090), `panel-correo.ts` (el correo de las 8:00, cron `/api/cron/resumen`) y `panel-tablero.ts` (las diez tarjetas del
Tablero: cambio en número, porcentajes y pies, a partir de `admin_tablero()`, 076).

## Skills instaladas

`.claude/skills/` trae tres familias (licencias en `_licenses/`, detalle en su README):

- **veinte de Emil Kowalski** (MIT): animación, gestos y criterio de interfaz. Para la app,
  la que toca es `animate-expo`; `animate` y las demás hablan de la web.
- **`impeccable`** (Apache 2.0): órdenes de diseño (`critique`, `audit`, `polish`…).
- **`design-taste-frontend`** (MIT): para el sitio. Solo por su nombre.

**Este documento y `docs/DISENO.md` van por delante de ellas.** Traen la opinión de otra casa;
la nuestra ya está decidida. Si su consejo es mejor, se cambia la regla en su documento, con
la razón escrita. Tres cosas que aquí no se hacen: no se corren `/impeccable init` ni
`document` (escribirían un `PRODUCT.md` y un `DESIGN.md` que duplican estos documentos),
`learn-taste` escribe en `docs/DISENO.md` y no en un archivo nuevo, y ninguna orden
reproduce escudos ni logotipos por ambiciosa que sea.

## Lee estos antes de tocar sus áreas

- `docs/ARQUITECTURA.md`: la base, las funciones, la ingesta, el panel y los despliegues.
- `docs/DISENO.md`: los valores y las reglas visuales ya decididas.
- `docs/TRAMPAS.md`: **errores ya cometidos aquí.** Antes de publicar una actualización,
  escribir SQL, tocar el acceso o configurar una tienda.
- `docs/ESTADO.md`: qué está hecho, qué falta y qué sigue abierto.
- `docs/etapa-4/decisiones.md` y `docs/etapa-5/decisiones.md`: cada pantalla, con lo que se
  eligió, cómo está hecha, qué se probó y qué quedó pendiente.
- `docs/etapa-4/02-configurar-acceso.md`: Google, Apple y las plantillas de correo.
- `docs/etapa-4/03-ingesta-programada.md`: la tarea de Vercel y sus variables.
- `supabase/migracion-v1/LEEME.md` y `docs/etapa-5/33-migracion-v1.md`: el relevo.
- `apps/sitio/AGENTS.md`: antes de escribir cualquier cosa de Next.js.

## Nunca

- **Reproducir logotipos de liga ni escudos de club, en ninguna parte**, tampoco en En vivo.
  La identidad de un equipo es su prenda: jersey o casco con dos colores y un patrón. Dos
  excepciones decididas, y solo esas: las fotos de las noticias (contenido ajeno, acreditado
  y enlazado, nunca copiado) y las fotos que la gente sube a su grupo.
- **Prometer premios, costo de entrada o dinero.** Cambia el régimen legal y exigiría permiso
  de SEGOB. El pozo, solo con Chispas ganadas.
- **Enseñar una casa de apuestas, un momio o un enlace a una.** Las noticias que hablan de
  apuestas se descartan al leerlas.
- **Sacar la llave secreta de Supabase del servidor.** Ignora todo el RLS.
- **Pedir o escribir un secreto en el chat o en el repositorio**: contraseñas, la `.p8` de
  Apple, el keystore de Android, el JSON de Firebase. Van en el SQL Editor, el Vault, Vercel
  o expo.dev, y los pone Braulio.
- **Escribir en la base de la v1** (`lvwyhsdvdnqmgacgmhsu`). Se lee por `dblink`, en solo
  lectura, y nada más.
- **Revocar la llave de APNs**: es la misma de la v1, que sigue en producción.
- **Mandar datos personales a un servicio externo** que no esté en el aviso de privacidad.
- **Borrar una fila de `equipos`**: los partidos apuntan a ella.
