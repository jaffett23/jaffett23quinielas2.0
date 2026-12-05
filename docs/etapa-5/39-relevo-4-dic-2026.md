# El relevo del 4 de diciembre de 2026 · qué se hizo, con qué resultado y qué falta

Registro de lo ejecutado el 4 de diciembre de 2026 (la hora de abajo es UTC; en la Ciudad de México
son seis horas menos) siguiendo `docs/etapa-5/38-cambio-de-dominio.md` y
`supabase/migracion-v1/LEEME.md`. Lo marcado **(comprobado)** se midió contra la base, Vercel, Expo o
la web en producción; lo marcado **(sin verificar)** no se pudo comprobar desde la sesión.

Decidido por Braulio: el relevo es **hoy**, aunque cae en viernes y el domingo hay NFL. Se advirtió
una vez del riesgo de hacerlo en fin de semana y se siguió adelante.

## 1. Antes del cambio

- **Un push a `main` NO publica en producción** (comprobado el 5 de diciembre: el commit
  `7074e87` salió como vista previa, con el alias `…-git-main-…`, igual que `fcfe455`). La
  producción de hoy es un redespliegue hecho a mano desde el panel (`fcfe455`). Las tareas
  programadas sí corren, porque hay un despliegue de producción. La causa: la rama de
  producción de Vercel seguía siendo `claude/install-project-skills-gy91qz`. Braulio la
  cambió a `main` el 5 de diciembre.
- Sitio: rutas de la v1 (`/quiniela`, `/bienvenida`, `/vivo`, `/tabla`, `/entrar`, `/registro*`,
  `/grupos*`, `/amigos`, `/invitacion/*`, `/p/*`, `/confirmar`, `/nueva-contrasena`) redirigen
  a `/` con 307; se quitó el `noindex` y se añadieron `robots.txt` y `sitemap.xml` (11 direcciones)
  **(comprobado)**.
- Correo: `RESEND_API_KEY` y `CORREO_REMITENTE` puestas en Vercel (producción). La llave de Resend
  solo manda desde el subdominio `envios.jaffett23.com`. El SMTP propio de Supabase funciona: llegó
  un correo con código de ocho dígitos (la app acepta de 6 a 8). El valor de las variables es
  sensible y no se pudo leer: **(sin verificar)** que el remitente de Vercel y el de Supabase sean
  el mismo subdominio.
- Los nueve crones de la v1 quedaron en *Disabled* (captura de Braulio).
- La base de la v1 se congeló con `alter database postgres set default_transaction_read_only = on;`.
  Dos copias seguidas (22:52 y 22:56 UTC) dieron los mismos conteos en las 23 tablas
  **(comprobado)**. La v1 sigue congelada. Para devolverla:
  `alter database postgres reset default_transaction_read_only;`.

## 2. La migración v1 → v2 (paso 2 del LEEME)

Corrida en este orden: `copiar()`, `mapear()`, `migrar()`, `verificar()`.

| Medida | Resultado |
|---|---|
| Cuentas v1 | 28 → 25 nuevas, 2 fusiones y 1 omitida |
| Predicciones de la v1 | 2,977: 2,818 mapeadas y 159 de Ligue 1 que no se migran |
| `migrar()` | 25 cuentas, 4 grupos, 17 miembros, 25 amistades, 2,818 predicciones, 91 reconocimientos |
| Puntos | `puntos_v1 = puntos_v2 = 2,587`, `diferencias = null`, `partidos_con_diferencia = 0` |
| Cuentas en v2 | 27 (las 25 nuevas más las 2 que ya existían) |
| Predicciones en v2 | 2,829; las 2,818 más 11 de las dos cuentas fusionadas **(suposición: no se revisó partido por partido)** |
| Predicciones distintas v1/v2 | 0 (eran 12 antes de migrar) |

- **4 grupos y 17 miembros, no los 6 y 19 del ensayo.** Se esperaba: `03_migrar.sql` respeta
  `migracion_v1.ajustes_grupo` (los grupos de prueba borrados en el ensayo no resucitan) y Pronos
  entra como `con_ia`, no como miembro. **(Sin verificar)** el contenido de `ajustes_grupo`.
- El `verificar()` que se corrió **antes** de `migrar()` no sirve: daba 2 cuentas y 28 puntos.
  Siempre va después.

**Chispas en cero.** `migracion_v1.sin_chispas('todos sin chispas')` borró 47 asientos del libro,
3 saldos y 4 artículos de inventario (0 Blobatar equipados) **(comprobado)**.

## 3. Último en pie, abierto y en cero (migración 043)

`043_uep_arrancar_en_cero.sql` añade `uep_ediciones.arranca` y `public.uep_arrancar('uep en cero')`
(sin permiso para `anon` ni `authenticated`; solo desde el SQL Editor). Se corrió una vez:

- Borró 4 elecciones y 4 estados de pruebas, fijó `arranca` y puso
  `funciones_activas.ultimo_en_pie = true`; `abierto: true` **(comprobado)**.
- La regla: cada edición arranca en la primera jornada en la que todavía no ha empezado ningún
  partido. Quien elige en esa jornada es oficial; quien entra después es espectador hasta la
  siguiente edición.

| Liga | Edición (jornadas) | Arranca |
|---|---|---|
| LaLiga | 1 (1–19) · 2 (20–38) | 16 · 20 |
| Premier | 1 (1–19) · 2 (20–38) | 14 · 20 |
| Serie A | 1 (1–19) · 2 (20–38) | 15 · 20 |
| NFL | 1 (5–22) | **18** |
| Liga MX | 1 (1–17) | sin arranque |

- **NFL en 18, no en 17:** la jornada 17 ya tiene un partido empezado (el del 4 de diciembre, 01:15
  UTC), así que no se puede abrir. Los otros partidos de la 17 siguen en la quiniela normal
  **(comprobado)**.
- **Liga MX** no tiene jornada sin empezar; entra con el siguiente torneo.
- Se corre **una sola vez**.

## 4. El dominio

- `SITIO_URL=https://jaffett23.com` en Vercel (producción) y redespliegue de producción
  (`dpl_3gejRgbUAwbQ5Qu4Nid5MsFgazAd`, commit `fcfe455`) **(comprobado)**; Vercel oculta el
  valor, **(sin verificar)** que no tenga barra final.
- `jaffett23.com` y `www.jaffett23.com` (308 al apex) pasaron al proyecto `jaffett23-v2`
  (captura de Braulio). `beta.jaffett23.com` se queda en la v1.
- Comprobado en `jaffett23.com`: `/`, `/privacidad`, `/reglas`, `/terminos`, `/borrar-cuenta`,
  `/quiniela-nfl` y `/app` dan 200; `/quiniela` y `/bienvenida` dan 307 a `/`; `/panel` pasa a
  `/panel/entrar`; `/api/cron/ingesta` da 401; `robots.txt` y `sitemap.xml` dan 200; sin
  `x-robots-tag`.
- `/privacidad` nombra a OpenAI (filtro de imágenes, solo la imagen), a Anthropic (las frases de
  Pronos, sin datos de la persona), a Resend, a Apple y a Google; `/reglas` dice que el partido
  cierra a la hora de su inicio por el reloj del servidor y que los penales no cambian el marcador.
- **Supabase Auth:** Site URL `https://jaffett23.com`; redirecciones `jaffett23://**`,
  `https://jaffett23.com/app/` y la de `…vercel.app/app/`; se quitaron `exp://**` y
  `http://localhost:8081/**` (captura de Braulio; **sin verificar** desde la base). La de
  `vercel.app` se quita después de la aprobación.
- Braulio probó el acceso real (correo, Google, Apple) y todo salió bien.
- **El cron corre solo:** una pasada de `vivo` cada 5 minutos, 0 errores en 24 h, y la completa a
  las 18:17 UTC **(comprobado en `ingesta_corridas`)**. Solo se ve la liga 3 en `vivo`; **(sin
  verificar)** si es lo esperado.

## 5. Compilación y envío a Apple

- iOS **2.0.0 (3)**, perfil `production`, commit `fcfe455`, SDK 58.0.0, `STORE`, terminó a las
  00:28 UTC. Variables públicas de Expo del entorno `production` cargadas: URL y llave
  publicable de la v2 **(comprobado)**.
- La primera orden se lanzó sin pantalla y se detuvo en las credenciales («Distribution
  Certificate is not validated for non-interactive builds»), pero antes subió el número de
  compilación de 1 a 2: por eso la buena es la 3. La compilación real la lanzó Braulio desde su
  computadora (Apple ID); se reutilizó el certificado de distribución y se generó un perfil de
  aprovisionamiento nuevo, de tipo App Store.
- **EAS Submit falló cuatro veces** con `INTERNAL_SERVER_ERROR: Failed to start the job`, en
  menos de un segundo y sin registros, mientras `status.expo.dev` marcaba degradados EAS Build,
  Workflows y Application Services. La quinta (a las 01:19 UTC, por `eas submit --id` con
  `ascAppId: 6808300755` puesto en `eas.json` solo para esa orden) terminó `FINISHED`. Se
  **sospecha**, sin poder confirmarlo, que fue el servicio degradado. EAS creó y guardó una llave de
  la API de App Store Connect.
- App Store Connect: liberación **manual**; Apple pidió además una captura de **iPad de 13"**
  porque `supportsTablet` es `true`. Se hicieron seis con la app web a 864 × 1152 y escala
  2.3889 (2064 × 2752), con los mismos datos simulados que las de iPhone. Se subieron y se mandó
  a revisión en la madrugada del 5 de diciembre (UTC).
- Cuenta de revisión `revision@jaffett23.com` (usuario `revision_tiendas`): confirmada, sin
  bloqueo, aceptó los términos después de `terminos_material_desde`, y su último acceso quedó
  registrado en la prueba de Braulio con la contraseña de las notas. Esa contraseña quedó
  visible en una captura de la conversación: se cambia al aprobarse la revisión.

## 6. Android

- La compilación de producción que hay es la **2.0.0 (versionCode 20)**, commit `a09e78e`
  (3 de diciembre). Desde entonces solo cambió algo nativo: `assets/icono-android.png` (el 23 sin
  marco). El resto (`app.json` de la web, el código de la app) viaja por OTA; `package.json` no
  cambió.
- **El icono adaptable y la imagen de arranque** están como debe ser (23 magenta sin marco, dentro
  de la zona segura de 66 %; arranque transparente sobre blanco). Falta decidir si se compila de
  nuevo (versionCode 21) o se usa la 20 más una OTA; la recomendación fue la segunda.
- **Sin verificar:** el inicio de sesión con Google en la compilación de Play (huella SHA-1 de la
  llave de firma).

## 7. Lo que sigue

Después de la aprobación de Apple:

1. ~~Braulio publica la versión (liberación manual)~~: aprobada y publicada el 5 de diciembre
   (`docs/etapa-5/40-lanzamiento-ios-2.0.0.md`).
2. Cambiar la contraseña de la cuenta de revisión y actualizarla en App Store Connect.
3. Quitar la redirección `…vercel.app/app/` de Supabase Auth.
4. Borrar el secreto `v1_conexion` del Vault.
5. ~~Poner `main` como rama de producción en Vercel~~: hecho el 5 de diciembre, en Settings ›
   Environments › Production › Branch Tracking.
6. ~~Publicar la OTA de Android al canal `production`~~: hecho el 5 de diciembre, grupo
   `5fc911d5`, commit `95ee36a`, **solo Android**; el `grep` dio 1.
7. Play Console: cuestionario de edad y contenido, seguridad de los datos, cuenta de demostración
   y pedir producción cuando Braulio decida.
8. ~~Las 4 vulnerabilidades de `npm audit`~~: revisadas el 5 de diciembre; ninguna llega a
   producción (`docs/ESTADO.md`).

**Revertir** (si hace falta antes de publicar): `select migracion_v1.deshacer();`, devolver el
dominio al proyecto `jaffett23`, reactivar los crones de la v1 y quitar el congelamiento de su base.
Ver la sección C de `docs/etapa-5/38-cambio-de-dominio.md`.
