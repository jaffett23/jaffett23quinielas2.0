# El día del cambio de dominio · lista y orden

Escrita el 4 de diciembre de 2026. Va **junto** con `supabase/migracion-v1/LEEME.md` (los datos) y
`docs/etapa-5/33-migracion-v1.md`. Lo marcado **(comprobado)** se miró ese día con Vercel o con el
repositorio de la v1 (solo lectura); lo marcado **(sin verificar)** no se pudo comprobar desde aquí.

## Lo que se encontró y cambia el plan

1. **La app v1 no es una app aparte: es un envoltorio web.** La 1.0.2 de iOS es una `WKWebView` que carga
   `https://jaffett23.com/quiniela`; la de Android es una TWA con `host: jaffett23.com` y `startUrl: /bienvenida`
   (comprobado en `nativo/` del repositorio de la v1). **El día que `jaffett23.com` apunte a la v2, todas las
   1.0.2 instaladas cargan el sitio nuevo.** Esas rutas de la v1 no existen en la v2 y darían 404:
   `/quiniela`, `/bienvenida`, `/vivo`, `/tabla`, `/entrar`, `/registro*`, `/grupos*`, `/amigos`, `/invitacion/*`,
   `/p/*`, `/confirmar`, `/nueva-contrasena`.
2. **La v1 tiene nueve tareas programadas** (`sync-marcadores` cada 5 min, `calificar`, `recordatorios`, `avisos`…)
   en su propio proyecto de Vercel (`jaffett23`). Siguen corriendo mientras el proyecto exista, aunque el dominio
   se mude. Con la base de la v1 en solo lectura fallarían, y `recordatorios` y `avisos` pueden mandar avisos
   viejos. **Hay que apagarlas el mismo día.**
3. **El dominio `jaffett23.com` (y `www`, con 308 al apex) está en el proyecto de la v1**; `beta.jaffett23.com`
   también. El proyecto `jaffett23-v2` solo tiene direcciones de `vercel.app` (comprobado).
4. **Los últimos cinco despliegues de `main` en `jaffett23-v2` son de vista previa, no de producción** (`target`
   vacío). El último de producción es el del commit `46efd58`. Las tareas programadas **solo corren en
   producción**. Antes del cambio hay que confirmar en Vercel › Settings › Git cuál es la rama de producción y
   que un push a `main` publique en producción (comprobado el síntoma; la causa, sin verificar).
5. **Variables de producción que faltan en `jaffett23-v2`** (comprobado, solo nombres): están
   `ANTHROPIC_API_KEY`, `CRON_SECRET`, `APISPORTS_KEY`, `SUPABASE_SECRET_KEY` y `SUPABASE_URL`. **Faltan
   `RESEND_API_KEY` y `CORREO_REMITENTE`** (sin ellas no sale el correo de incidencias) y `EXPO_ACCESS_TOKEN`
   (opcional: sin él las notificaciones salen sin token de acceso; sin verificar si la cuenta de Expo lo exige).
   `NEXT_PUBLIC_SUPABASE_*` viene de `apps/sitio/.env`, versionado: no falta. `PANEL_PRUEBA_*` **no debe existir
   nunca en Vercel** (es el atajo de desarrollo del panel): no existe. ✔
6. **El proyecto no tiene errores en tiempo de ejecución en los últimos 7 días** (comprobado) y su protección de
   Vercel es `all_except_custom_domains`: el dominio propio queda público sin tocar nada (comprobado).
7. **La v1 sirve `/.well-known/apple-app-site-association` y `assetlinks.json`** y su app de iOS declara
   `applinks:` y `webcredentials:jaffett23.com`. La v2 no usa enlaces universales (el `app.json` no declara
   dominios asociados), así que dejar de servirlos no rompe la 2.0.0; solo deja a las 1.0.2 sin enlaces
   universales hasta que actualicen.
8. **La v1 tiene `robots.ts` y `sitemap.ts`; la v2 no.** Al quitar el `noindex`, el sitio queda sin mapa.

## A · Antes del día (nada de esto toca producción visible)

- [ ] **Vercel › `jaffett23-v2` › Settings › Git:** comprobar la rama de producción y que `main` publique en
      producción. Si no, corregirlo. Verificar con un despliegue de producción que el último commit esté vivo.
- [ ] **Variables de producción:** agregar `RESEND_API_KEY`, `CORREO_REMITENTE` y, si aplica,
      `EXPO_ACCESS_TOKEN`. `SITIO_URL=https://jaffett23.com` se agrega **el día**, no antes.
- [x] **Quitar el `noindex`** y **agregar `robots.ts` y `sitemap.ts`** (hecho el 4 dic 2026, aprobado por Braulio; la
      portada, las seis ligas y los legales; `/panel`, `/api` y `/app` no se indexan). No se ven hasta el cambio.
- [x] **Redirecciones de las rutas de la v1** (hecho el 4 dic 2026, aprobado; temporales, en `next.config.ts`): llevar `/quiniela`,
      `/bienvenida`, `/vivo` y `/tabla` a `/` (la portada, que ofrece «Jugar en la web» y las tiendas). **No a
      `/app`**: en un teléfono `/app` redirige a la tienda y, mientras la 2.0.0 no esté aprobada, mostraría la
      1.0.2. Sin verificar cómo reacciona la `WKWebView` de la 1.0.2 a la portada nueva.
- [ ] **Texto legal:** abrir en el despliegue de producción `/privacidad`, `/reglas` y `/terminos` y comprobar
      que dicen lo de la v2 (OpenAI, Pronos, Blobatar). Hoy `jaffett23.com` sirve los de la v1.
- [ ] **Google y Apple:** el dominio autorizado y las URL de la consola ya son `jaffett23.com` (`docs/etapa-4/
      02-configurar-acceso.md`); confirmar que no cambia nada con la mudanza.
- [ ] **Cuestionario de edad de Apple:** repasar que «Concursos» esté en el valor que ya exigió Apple a la v1
      (en su respuesta a App Review se corrigió a «Frecuente») y «Apuestas» en «Sí».
- [ ] **Elegir el día:** entre semana, lejos de una jornada fuerte, y con la revisión de Apple por delante.

## B · El día, en este orden

1. **Apagar las tareas de la v1:** Vercel › proyecto `jaffett23` › Settings › Cron Jobs › desactivar (sin
   verificar que exista ese interruptor; si no, quitar `crons` de `vercel.json` de la v1 y redesplegar, que lo
   hace Braulio: ese repositorio es solo de referencia).
2. **La v1 en solo lectura** (la v1 no trae modo de mantenimiento; se congela su base, en el SQL Editor del proyecto de la v1:
   `alter database postgres set default_transaction_read_only = on;`, y para devolverla `alter database postgres reset default_transaction_read_only;`;
   sin verificar cuánto tardan en reconectarse las conexiones ya abiertas del pool) y la migración: pasos 1 a 3 de `supabase/migracion-v1/LEEME.md`
   (`deshacer`, `copiar`, `mapear`, `migrar`, `verificar`). Parar si `verificar()` no dice lo mismo que el ensayo.
3. **Todos sin Chispas y Último en pie en cero** (decidido el 4 dic 2026, opción B). En este orden, en el SQL Editor de la v2:
   `select migracion_v1.sin_chispas('todos sin chispas');` y luego `select public.uep_arrancar('uep en cero');`
   (migración 043, ya aplicada; ensayada en transacción). La segunda borra las elecciones y estados de prueba,
   fija en cada edición la jornada de arranque (la primera sin partidos empezados) y abre el interruptor.
   Quien elige desde ahí es oficial con 5 vidas. Liga MX queda sin arranque (Liguilla) hasta el próximo torneo.
   Se corre **una vez**: si se repitiera con gente ya jugando, borraría sus elecciones.
4. **`SITIO_URL=https://jaffett23.com`** en las variables de producción de `jaffett23-v2` y un redespliegue de
   producción.
5. **El dominio:** en Vercel, quitar `jaffett23.com` y `www.jaffett23.com` del proyecto `jaffett23` y agregarlos a
   `jaffett23-v2` (`www` con redirección 308 al apex, como estaba). **`beta.jaffett23.com` se queda en la v1**: es
   la salida de emergencia.
6. **Supabase Auth:** Site URL `https://jaffett23.com`; redirecciones `https://jaffett23.com/app/` (con la
   diagonal final), `jaffett23://**`; **quitar `exp://**` y `http://localhost:8081/**`**.
7. **Comprobar desde fuera** (curl o navegador, sin sesión): `/` 200 · `/privacidad`, `/reglas`, `/terminos` con el
   texto de la v2 · `/borrar-cuenta` · `/quiniela-nfl` · `/app/` carga · `/quiniela` y `/bienvenida` redirigen ·
   `/panel` pide acceso · `/api/cron/ingesta` sin secreto contesta 401 · el `robots.txt` y el `sitemap.xml`.
8. **Entrar de verdad** en la web con correo, con Google y con Apple; llenar un marcador y borrarlo.
9. **Ver una pasada de la tarea** (`*/5`) en los registros de Vercel: partidos y actualización reciente en `panel/salud`.
10. **Borrar el secreto `v1_conexion`** del Vault (paso 5 del LEEME).
11. **Solo entonces: «Añadir a revisión»** con **publicación manual**, comprobando antes, una vez más, las dos
    direcciones (`/privacidad` y `/reglas`) y que la cuenta de revisión entre (`crear_cuenta_revision()` si no).
12. Con la 2.0.0 aprobada y publicada en las dos tiendas: paso 6 del LEEME (la cuenta «Demo account» de la v1 en
    Play Console).

## C · Si algo sale mal

- **La v1 congelada:** `alter database postgres reset default_transaction_read_only;` en el SQL Editor de la v1.
- **Dominio:** devolver `jaffett23.com` y `www` al proyecto `jaffett23` (un minuto) y reactivar sus tareas.
- **Datos:** `select migracion_v1.deshacer();` deja la v2 como antes de migrar. La v1 no se escribió nunca.
- Lo que no se deshace: lo que la gente haya hecho en la v2 después del cambio. Por eso la verificación 7 y 8 va
  **antes** de avisar a nadie.

## D · Después

- La v1 se conserva un mes (proyecto y base) y luego se pausa; sus tareas siguen apagadas.
- Mientras la 2.0.0 no esté en las tiendas, las 1.0.2 enseñan la portada nueva. Es una ventana de uno a tres días
  (la revisión de Apple); conviene elegir el día para que no caiga en fin de semana.
- El clip de App y la declaración de accesibilidad quedan para la 2.1.
