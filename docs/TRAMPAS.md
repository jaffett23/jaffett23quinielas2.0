# Trampas

Errores ya cometidos en este proyecto. Cada uno costó horas o una compilación; se escriben
para no pagarlos dos veces. **Trampa nueva, entrada nueva**: qué pasó, por qué y qué se hace
desde entonces.

Escrito el 4 de diciembre de 2026.

## Actualizaciones (OTA) y compilaciones

**Un dato nuevo no va en una llave que la versión publicada ya lee.** La 047 guardó las bajas
de la NFL en `partido_detalle.datos.bajas`, la llave del futbol, con otra forma y un lado en
`null`; la versión de la tienda contaba `bajas.visitante.length` y se cerraba al abrir el
partido (7 de diciembre de 2026). *Desde entonces:* las bajas de la NFL van en `bajas_nfl`
(049), y antes de guardar algo nuevo en `partido_detalle` se busca quién lee esa llave en la
app **publicada**, no solo en la de `preview`.

**Una actualización no lee `apps/movil/.env`.** Con `eas update --environment preview` el
paquete solo lleva las variables dadas de alta en Expo para ese entorno. No había ninguna:
todas las actualizaciones tronaban al arrancar con «Faltan EXPO_PUBLIC_SUPABASE_URL…» y el
teléfono volvía en silencio a la versión integrada. *Desde entonces:* las dos variables
públicas están en Expo para `preview`, `production` y `development`, y **después de publicar
se comprueba que el paquete lleve la dirección de la base** (los dos `grep` de `CLAUDE.md`)
antes de avisar.

**`eas-cli` viejo publica actualizaciones que el teléfono marca como fallidas.** Pasó con la
16. *Desde entonces:* siempre `npx -y eas-cli@28` o la versión actual.

**Una actualización que falla no avisa.** El teléfono se queda con lo que tenía. Lo único
que lo enseña es Yo › Ajustes › versión y «Enviar diagnóstico» (`diagnosticos_app`).

**Lo nativo no viaja por actualización.** El icono, la imagen de arranque del sistema, un
permiso nuevo en `app.json` y cualquier librería con código nativo (`expo-image-picker`,
`expo-image-manipulator`…) esperan a la siguiente compilación. Antes de prometer «sale por
OTA», se mira si el cambio toca `app.json` o `package.json`.

**El canal `production` lo escuchan las dos tiendas con la misma `runtimeVersion`.** Una OTA
sin `--platform` le llega también a la compilación de iOS que esté en revisión de Apple.
*Desde entonces:* mientras Apple revisa, las OTA de Android van con `--platform android`.
Una OTA más vieja que el paquete integrado no se carga (el teléfono solo toma una más
nueva), así que `bee78fe9` (4 de diciembre) no toca a la 2.0.0 (3) de iOS.

**`experiments.baseUrl` también entra en el paquete nativo**, no solo en la web: `expo-router`
lleva `"/app"` en `appendBaseUrl` y `stripBaseUrl`, y los recursos quedan registrados como
`/app/assets/...`. En el teléfono no estorba (los recursos van por hash), pero
`stripBaseUrl` le quita `/app` a cualquier ruta que empiece así: **ninguna ruta de la app
puede empezar por `/app`** (p. ej. `/apuestas` o `/apple`).

**La v2 reemplaza a la v1 en el teléfono donde se instale.** Comparten `com.jaffett23.app`.

**Android firma con la llave de subida de la v1.** EAS generó una propia en la primera
compilación y Play la rechaza: solo acepta la registrada. El keystore de la v1 está en
expo.dev como predeterminado (el formulario pide terminación `.jks`: basta una copia
renombrada). Una app de prueba firmada con la otra llave se desinstala una vez.

**El `versionCode` de Android es remoto y la v1 ya gastó números.** La primera compilación
para Play salió con 20.

**Expo Go en Android no recibe notificaciones remotas.** Hace falta una compilación propia.

## La app

**`aspectRatio` con ancho en porcentaje, dentro de una hoja, mide cero en el iPhone.** Las
ocho portadas de la casa salían en blanco. *Desde entonces:* se mide con `onLayout` y se pasan
números.

**En iOS no se abre una pantalla del sistema mientras una hoja se está cerrando.** «Subir
foto» de la imagen de grupo cerraba la hoja (un `Modal` con fundido) y llamaba a la galería en
el mismo instante: iOS no la presentaba y tampoco daba error. La hoja se abría y las portadas
se guardaban, pero nunca llegó una foto a la base (visto el 7 de diciembre de 2026 en los
registros: muchas `imagen_grupo_cupo` y ninguna `imagen_grupo_preparar`). *Desde entonces:*
`Hoja` acepta `alTerminarDeCerrar` (el `onDismiss` del `Modal`) y en iOS la galería, la
cámara, un selector de archivos o un diálogo del sistema se abren ahí, con un respaldo por
tiempo. En Android y en la web se abren al momento: la web exige que salgan del mismo toque.

**`refreshing={isRefetching}` empuja el contenido cada vez que se abre una pestaña.**
TanStack Query vuelve a pedir al abrir, el girador se enciende sin que nadie jale e iOS
desplaza la pantalla. *Desde entonces:* `ui/recarga.ts`, que gira solo al jalar. Pantalla
nueva con «jalar para recargar», usa eso.

**Una lectura que depende de la jornada lleva la jornada en su llave.** En Fantasy, `mia` se pide sola cada
30–60 s y el mercado no: con la pantalla abierta al pasar de la jornada 18 a la 19 de la Premier (30 de diciembre de 2026),
la cancha ya decía «Jornada 19» con los candados y los ceros de la 18, y no dejaba cambiar a esos jugadores. La base
estaba bien. *Desde entonces:* `useMercado` lleva la jornada en la llave y, mientras llega el nuevo, enseña los
precios sin los cierres viejos. En production desde el 30 de diciembre de 2026 (2.1.1, 2.1.0 y 2.0.0; Android 2.1.1 = main
más la barra de `claude/project-thread-5d9z1z`, que sigue fuera de main).

**Dos llaves iguales en un `StyleSheet.create` no dan error: gana la última.** Pasó con
`renglon` en `Avisos.tsx`.

**La imagen de arranque y la capa animada deben medir lo mismo.** `ANCHO_ARRANQUE` y
`imageWidth` de `app.json` son el mismo número. Si cambia uno, cambia el otro, o el 23 salta
de tamaño en el relevo.

**Un texto largo en una columna angosta se corta.** «Usuario bloqueado» no cabía en la tabla
del grupo; quedó «Bloqueado». Los textos de una celda se prueban a 390 px con el caso más largo.

**Las imágenes de las noticias se cargan desde el servidor de la fuente**, y algunos bloquean
el enlace en caliente. Si no carga, queda el titular solo: no es un error nuestro y no se
«arregla» copiando la imagen.

## La app web y el sitio

**Vercel solo instala las dependencias del sitio.** El build que exporta la app falló con
«module `expo` is not installed». *Desde entonces:* `scripts/app-web.mjs` instala el
monorepo si no encuentra Expo, y aborta si el paquete exportado no lleva la dirección de la
base o no hay `index.html`.

**Con `experiments.baseUrl: "/app"`, el regreso de Google y Apple en la web es
`<origen>/app/`**, con la diagonal final, y esa dirección exacta tiene que estar en la lista
de redirecciones de Supabase Auth para cada dominio.

**`/app` se redirige con 307, no con 308.** Un permanente se queda en la caché del teléfono.
Y solo `/app` exacto: una ruta interior es donde aterriza el regreso del acceso.

**Este Next.js no es el del entrenamiento** (`apps/sitio/AGENTS.md`). El archivo es
`proxy.ts`, no `middleware.ts`. Antes de escribir, se lee `node_modules/next/dist/docs/`.

**Un módulo con prueba no importa nada del marco.** `node --test` no resolvió un import
hacia un archivo del sitio que arrastraba a Next. *Desde entonces:* la regla pura devuelve
una clave (`"apple"`, `"google"`) y quien la usa la convierte en la dirección.

**Comprobar un cambio contra un build viejo.** Una redirección «no funcionaba» y era el
build anterior. Se reconstruye antes de medir.

**Cambiar de rama de trabajo no cambia la rama de producción de Vercel.** Cuando se pasó a
trabajar sobre `main` (4 de diciembre de 2026), Vercel seguía publicando en producción la
rama `claude/install-project-skills-gy91qz`, y cada push a `main` salía como vista previa
(`target: null`, alias `…-git-main-…`); la producción se mantenía con «Redeploy» a mano. Se
arregló el 5 de diciembre en Settings › **Environments** › Production › **Branch Tracking**
(ya no está en Settings › Git). La API de Vercel no enseña ese campo. *Desde entonces:*
después de cada push se mira el despliegue y se confirma `target: production` y el alias
`jaffett23.com` antes de decir que algo está publicado.

## La base

**Un parche con un ancla de varias líneas falla en el SQL Editor.** La 048 parchaba
`avisos_generar` buscando un texto de tres líneas: contra la base, por el conector, aparecía
una vez; pegado en el SQL Editor, cero, y abortó con «alguna ancla no aparece exactamente una
vez» (7 de diciembre de 2026). *Desde entonces:* toda ancla de un `replace` sobre
`pg_get_functiondef` es de **una sola línea**, y cada una avisa por separado si no aparece.

**Una función se reescribe desde la base, no desde la migración que la creó.** La 057 rehízo
`mis_grupos`, `grupos_publicos`, `grupo_por_codigo` y `grupo_abierto` partiendo de la 017/018, y
la 060 encima de la 057: se perdieron la imagen del grupo (031), el filtro de archivados (024) y,
en `crear_grupo`, el interruptor de Último en pie (036) y los grupos privados de la cuenta de
revisión (037). Tres días sin imágenes en la app hasta que Braulio lo notó (14 de diciembre de
2026; la 067 lo repone). *Desde entonces:* antes de reescribir una función se lee su
`pg_get_functiondef` vigente (o se buscan **todas** las migraciones que la tocan, también las que la
parchan con `replace`) y el ensayo prueba que lo viejo sigue: una columna que la app lee, un candado.

**Una política de `UPDATE` abre más de lo que parece.** Las dos que tenía `grupos` dejaban
cambiar la liga del grupo o la propia fecha de ingreso escribiendo a la tabla. *Desde
entonces:* las ediciones van por función (`editar_grupo`, `marcar_favorito`) y las tablas no
tienen políticas de escritura.

**Una función de disparador es ejecutable desde fuera si no se le quita el permiso** (006).
Función nueva con privilegios, se revisa quién la puede ejecutar.

**Antes de agregar una columna, se busca si el dato ya existe.** La 021 guardó los avisos en
una columna nueva cuando la 002 ya tenía `preferencias_avisos`; la 022 lo deshizo.

**Una función que nadie llama es una puerta abierta.** `editar_perfil` dejaba cambiar el
usuario sin límite. Se borró.

**El proxy de las sesiones en la nube reemplaza `Authorization` en toda llamada a Supabase
con la llave secreta.** Desde ahí ninguna llamada lleva la sesión de una persona (Auth
contesta «missing sub claim»): no se puede probar lo que depende de quién llama sin un
rodeo, y un rodeo publicado se despublica al terminar.

**El proyecto usa las llaves nuevas de Supabase y tokens ES256.** La Edge Function va con
`fetch` y la llave secreta en `apikey`, como la ingesta; el cliente de siempre no sirve ahí.

**Sin la llave del filtro, la imagen no se publica**: contesta «No se pudo revisar», que no
cuenta como rechazo. Un fallo del servicio no puede castigar a nadie.

**La plantilla «Magic Link» de Supabase tiene que llevar `{{ .Token }}`.** Si no,
`/borrar-cuenta` manda un enlace en vez del código.

**El largo del código del correo lo decide Supabase**, no nosotros: la app acepta de 6 a 8
dígitos.

## La ingesta y los proveedores

**Las jornadas se numeran por su número, no por la fecha del primer partido.** Un adelantado
de la Jornada 23 se colaba entre la 14 y la 15.

**Una jornada vieja y vacía chocó con el número provisional de los cuartos** y la Liga MX
dejó de actualizarse dos días (032). La ingesta limpia sola esos restos; la señal es «tres
corridas seguidas con error» en Salud.

**El proveedor antepone el torneo a la fase**: «Apertura - Semi-finals» se guardó como nombre
de jornada. `rondaFutbol` lo separa.

**Las horas de API-Sports se equivocan**, sobre todo cuando pone todos los partidos de una
jornada a la misma hora. *Desde entonces:* el cotejo con ESPN (033) corrige con 10 minutos o
más de diferencia y un solo candidato claro, y «Hora por confirmar» aparece con tres o más
partidos a la misma hora exacta a más de 7 días.

**Un aplazado no reprogramado puede quedar como «cancelado»** en el proveedor. Las
predicciones siguen en esa fila y se califican solas si se reprograma.

**En un cambio, `player` es quien sale y `assist` quien entra.** Una tarjeta sin id de
jugador es del cuerpo técnico.

**Los nombres no coinciden entre alineación y eventos** («A. Tchouaméni» y «Aurelien
Tchouameni»). Cada bloque pinta el suyo; cruzarlos pide el id.

**El proveedor no dice en qué orden van sus «últimos cinco».** Los calculamos nosotros.

**Futbol y NFL son dos suscripciones con cupos separados.** Un domingo con 13 partidos de
NFL ronda las 1,100 peticiones solo de detalle.

**Un ticket de Expo no es una entrega.** Dice «lo recibí»; el recibo, 15 minutos después,
dice si Apple o Firebase lo entregaron. `DeviceNotRegistered` da de baja; lo demás no castiga
al teléfono.

**Si se cae la corrida entera, no avisa nadie.** El aviso de incidencias lo manda la propia
corrida. Lo que queda es el registro de Vercel.

## La migración desde la v1

**Los textos de la v1 arrastran reglas que la v2 no tiene.** Los términos decían «tu
estado»; la ficha de la App Store nombraba la Ligue 1, CarPlay, las Live Activities y los
escudos en En vivo. Todo texto que venga de la v1 se lee contra la v2 antes de usarse.

**Los códigos de grupo de la v1 tienen 6 caracteres y la app solo acepta 8.** Se generan
nuevos al migrar.

**ESPN y API-Sports no comparten identificadores ni nombres.** Los equipos se emparejan por
votos entre partidos cercanos, no por nombre.

**La v1 nunca se escribe.** La conexión arranca cada sesión en solo lectura, y se comprobó.

## Las tiendas

**El número bajo un campo de App Store Connect es lo que SOBRA, no lo que mide el texto.**
Un texto promocional de 138 caracteres enseña «32» (170 − 138).

**Las imágenes de la ficha de Apple no llevan canal alfa**, ni precios, ni direcciones web,
ni nombres de otras plataformas.

**La ficha de Apple declara 18+ con «Gambling: Sí»** por enseñar una probabilidad derivada
del mercado, no por la quiniela. Lo que cambie eso es un cambio de producto, no de ficha.

**Google Play exige 12 probadores durante 14 días** en una cuenta personal antes de dejar
pedir producción, y una página pública para borrar la cuenta (`/borrar-cuenta`).

**El secreto de «Entrar con Apple» caduca cada 6 meses** (`npm run apple-secreto`).

**La primera compilación de producción de iOS no corre sin pantalla.** Con
`--non-interactive` se detuvo en «Distribution Certificate is not validated for
non-interactive builds», y aun así subió el número de compilación (la buena del 4 de
diciembre de 2026 fue la 3, no la 1). *Desde entonces:* la primera de cada perfil la lanza
Braulio en su computadora, con su Apple ID; las siguientes reutilizan las credenciales.

**`eas submit` sin pantalla necesita `ascAppId`** (`6808300755`) en el perfil de `submit`
de `eas.json`. Y puede fallar con `INTERNAL_SERVER_ERROR: Failed to start the job` en menos
de un segundo y sin registros: el 4 de diciembre falló cuatro veces mientras
`status.expo.dev` marcaba servicios degradados, y la quinta, una hora después, pasó.
*Desde entonces:* ante ese error se mira `status.expo.dev`, se reintenta más tarde con
`eas submit --id <compilación>`, y el plan B es Transporter en una Mac.

**Con `supportsTablet: true`, Apple exige capturas de iPad de 13"** (2064 × 2752) aunque la
app sea de teléfono, y no deja «Añadir a revisión» sin ellas. Se hacen con el arnés de
`scripts/tienda-capturas/` a 864 × 1152 y escala 2.3889.

**Las capturas de App Store Connect van por tamaño de pantalla, y cada espacio guarda las suyas.**
Se subieron las de la v2 en 6.3" y el espacio de 6.5" se quedó con las de la v1: Apple rechazó la
2.0.0 por eso (2.3.3, 5 de diciembre de 2026). *Desde entonces:* se generan los tres tamaños de
iPhone (6.9", 6.5" y 6.3") y en «Ver todos los tamaños en el gestor de contenido» se revisa que
ninguno conserve capturas viejas.

**La URL de soporte tiene que ser una página de soporte** (guía 1.5): `/reglas` no cuenta. Es
`jaffett23.com/ayuda`.

**Una contraseña que sale en una captura ya no es secreta.** La de la cuenta de revisión se
vio en la conversación del 4 de diciembre. *Desde entonces:* se cambia en cuanto Apple
apruebe, y en las capturas que se comparten se tapa antes.

**Después de un rechazo, «Añadir a revisión» sale en gris.** La versión sigue dentro del envío
rechazado, y un envío con problemas sin resolver no acepta nada nuevo. Se reenvía desde el envío
(Revisión de apps › el envío › «Resubmit to App Review»), no desde la página de la versión.

**Mientras la v1 siga en Google Play, `/app` en un Android lleva a la v1.** `proxy.ts` manda los
teléfonos a su tienda, y en Play la ficha todavía tiene la 1.0.2, una TWA de `jaffett23.com`.
*Desde entonces:* a quien usa Android se le da `jaffett23.com/app/acceso` (una ruta interior
siempre abre la web) hasta que la 2.0.0 de Android esté en producción.

**Un correo a todos es solo para quien aceptó correos.** La casilla del registro (y la de la v1)
queda en `perfiles_privado.acepta_email_en`; nulo es no. Pronos (`es_ia`) y la cuenta de revisión
(`es_revision`) nunca van. Un anuncio dentro de la app va por `avisos_log` con una clave única,
así respeta interruptor, tope, horario y bandeja (`docs/etapa-5/40-lanzamiento-ios-2.0.0.md`).

**Los tokens de push de la v1 no son de Expo.** Eran APNs directos y suscripciones web: no se
pueden usar desde la v2. Un aviso de hoy solo suena en quien ya abrió la v2 y dio permiso.

## Herramientas de trabajo

**Un comando que borra con comodín puede ser bloqueado por el entorno.** En vez de borrar,
el script acepta a dónde escribir (`--guias=<carpeta>`).

**Un bloque de código largo puede verse cortado en la pantalla de quien lee.** Lo que hay
que copiar entero se entrega también como archivo.

## Live Activities (8 de diciembre de 2026, antes de la primera prueba)

Tres trampas que Expo documenta para `expo-widgets` 58 y que `packages/ingesta/src/actividades.ts`
ya evita. Si alguien reescribe el envío, que no las pierda:

- **`content-state` es `{ name, props }` con `props` en TEXTO JSON.** Con los campos sueltos, Apple
  contesta 200 y la actividad no cambia. `name` es el de `createLiveActivity` en la app
  (`PartidoQuiniela`, `PartidoUep`).
- **Arrancar desde el servidor exige `alert`**, o no arranca, también sin error.
- **Un token de una app de desarrollo (Xcode o development client) solo sirve con
  `api.sandbox.push.apple.com`.** Las compilaciones internas de EAS (perfil `preview`, ad hoc) y
  las de tienda van firmadas para producción y usan `api.push.apple.com`. La app manda su
  `entorno` con cada token (`desarrollo` solo con `__DEV__`). Corregido el 8 de diciembre de 2026:
  la primera versión de esta nota decía que la interna iba al sandbox.
- **`/fixtures?live=` del futbol no acepta un id solo** (`live=2` contesta «The Live field does not
  match…» y no trae nada). Pide dos o más (`39-140`) o `all`. Pasó el 8 de diciembre de 2026 con la
  Champions sola en juego: la consulta de 30 s no actualizó nada durante 30 minutos hasta que
  `parametroLive` lo resolvió. Lo vimos porque el marcador solo cambiaba a los :x0 y :x5.

- **La NFL manda `status.short: null` entre cuartos** (`long: "End of Period"`), y `games?live=all` no
  trae ese partido. Pasó el 25 de diciembre de 2026: «programado» por omisión borró el marcador a
  medio juego y cerró las tarjetas. Un estado desconocido con marcador se trata como en juego.

- **Vercel no instalaba dependencias nuevas de otros workspaces** (8 de diciembre de 2026): con
  la caché restaurada, su `npm install` contestaba «up to date in 1s» y faltaban `expo-widgets` y
  `patch-package`; la exportación web de la app tronó. `apps/sitio/vercel.json` fija
  `installCommand: cd ../.. && npm ci`, que instala exactamente el `package-lock.json`. El
  `postinstall` (`scripts/parches.mjs`) se salta si no encuentra patch-package, salvo en EAS
  (`EAS_BUILD`), donde falla.

- **Una OTA solo llega a la versión con que se publicó** (`runtimeVersion: appVersion`). Con la
  2.1.0 interna en el iPhone y la 2.0.0 en las tiendas, la versión no puede vivir fija en
  `app.json`: la decide `VERSION_APP` del entorno de EAS (`app.config.js`, 8 de diciembre de
  2026). Publicar a `preview` sin `--environment preview` mandaría la OTA a la 2.0.0, y el
  iPhone no la vería.

- **Un `null` en las props de un widget truena `updateTimeline`** («Exception in HostFunction:
  <unknown>»): UserDefaults no guarda `NSNull`. `registro.ios.ts` limpia los nulos (`sinNulos`)
  antes de escribir. Pasó el 8 de diciembre de 2026: los widgets salían vacíos.
- **Nada de componentes anidados dentro de una función `'widget'`** (8 de diciembre de 2026). El
  React Compiler toma `const Prenda = (...) => <ZStack…/>` por componente y le mete `_c(n)`, su
  caché; dentro de la extensión `_c` no existe, el diseño truena y, en la compilación de
  lanzamiento, no hay cuadro rojo: la Live Activity sale **negra** y el widget **en blanco**. Las
  piezas van como funciones en minúscula que se llaman (`{prenda(p.local, 26)}`).
  `fuera-espejo.test.ts` lo vigila. Para ver lo que de verdad viaja, los diseños están como texto
  en el `.hbc` exportado (en UTF-16 si llevan acentos): buscar `function(p,env){`.
- **Después de reiniciar el iPhone puede correr la versión que venía en la compilación, no la última
  OTA.** iOS abre la app antes de desbloquear, expo-updates no puede leer lo descargado y usa la de
  respaldo, que además vuelve a guardar **sus** diseños de widgets y tarjetas. Una falla ya corregida
  por OTA regresa así (26 y 27 dic 2026: tarjetas vacías por la `_c` de la compilación 3). Lo que falla
  dentro de una compilación solo se cura con otra. En los registros de Supabase se distinguen por las
  RPC que llama cada arranque y por el agente, `Jaffett23/<compilación>`.
- **En Live Activities el fondo es `activityBackgroundTint`**, no `containerBackground`. Y un
  `linearGradient` en `containerBackground` de widget no pintó: el de «Cierra pronto» es liso.
- **Pantalla de inicio tintada o transparente (iOS 18+)**: el sistema pinta el widget de un solo
  color (`widgetRenderingMode` «accented»). Un relleno opaco se vuelve un bloque blanco que tapa
  el texto que lleva encima (el sello 23, la píldora «Cierra en», las barras). Visto el 9 de
  diciembre de 2026: en ese modo los rellenos van a media opacidad y las píldoras sin fondo.

- **El número de compilación de la extensión de widgets** (9 de diciembre de 2026): expo-widgets
  escribe `CFBundleVersion` de la extensión con `ios.buildNumber` de app.json, o «1» si no hay. Con
  la versión remota de EAS (`appVersionSource: remote` + `autoIncrement`) la app iba en 3 y la
  extensión en 1. *Desde entonces:* `appVersionSource: local`, y `ios.buildNumber` y
  `android.versionCode` se suben a mano en app.json antes de cada compilación de tiendas.
  El plugin `plugins/widgets-idioma.js` le pone a la extensión los idiomas de la app; va **antes**
  de expo-widgets en la lista (los `dangerousMod` corren al revés del orden de la lista).
  Para revisar: `node ../../node_modules/expo/bin/cli prebuild --platform ios --no-install` en
  `apps/movil`, leer `ios/ExpoWidgetsTarget/Info.plist` y borrar `ios/`.

- **Un `<Svg>` absoluto con `height="100%"` se encoge con el teclado y no se recupera** (22 de
  diciembre de 2026). En React Native, el porcentaje de un hijo absoluto descuenta el relleno del
  padre (`YGErrataAll`), y `KeyboardAvoidingView` con `padding` mete ahí el alto del teclado. En
  iOS, react-native-svg guarda el trazo de un `<Rect>` en porcentaje y no lo recalcula al crecer:
  el fondo de la liga se quedaba cortado al cerrar el teclado. *Desde entonces:* `Luces` va dentro
  de una `View` con `absoluteFill`, que no descuenta el relleno. En la web no se reproduce.
