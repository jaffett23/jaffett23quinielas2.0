# Etapa 5 · Decisiones

## Imagen de grupo (validada e implementada el 2 de diciembre de 2026)

Artefacto: `30-imagen-de-grupo.html`. Respuestas de Braulio:

| # | Pregunta | Decisión |
|---|---|---|
| 1 | Variante | **B** (portada ancha dentro del grupo, tarjetas con imagen en el catálogo) **con la forma de elegir de C**: ocho portadas de la casa al instante o «Subir mi foto». **Sin cámara** |
| 2 | Revisión | **Antes** de que nadie la vea |
| 3 | Filtro | **OpenAI omni-moderation** (gratuito) |
| 4 | Grupos públicos | Sale si pasa el filtro; el panel la lista para mirarla después |
| 5 | Escudos y logotipos en fotos de la gente | **Permitidos en todos los grupos**: «el deslinde nos protege». La hoja de la imagen lo dice y los términos lo dirán |
| 6 | Topes | **3 fotos a la semana por grupo**. Con 3 rechazos en 7 días, esa cuenta no sube imágenes durante 7 días |
| 7 | Cámara | No: solo la galería |
| 8 | Tinte | No: la foto tal cual |

Construido:
- **Migración 031**: `grupos.portada` (ocho claves), la bitácora `grupo_imagenes`, los dos almacenes
  (`grupos-revision`, privado, y `grupos`, público, ambos de 1 MB y solo JPEG), la política que solo
  deja escribir en la ruta exacta que dio `imagen_grupo_preparar`, y las funciones `imagen_grupo_preparar`,
  `portada_grupo`, `imagen_grupo_cupo`, `imagen_grupo_resultado` (solo la llave secreta),
  `imagen_vetada_hasta`, `admin_imagenes` y `admin_quitar_imagen`. Las funciones de grupos que ya
  existían devuelven `imagen` y `portada`; `reportar_grupo` acepta el motivo `imagen`; la franja de
  Salud señala a quien junta 3 rechazos en 7 días.
- **Edge Function `revisar-imagen`** (`supabase/functions/revisar-imagen`): comprueba la sesión, baja la
  foto privada, la manda al filtro y la publica o la rechaza. Va con `fetch` y la llave secreta en
  `apikey`, como la ingesta, porque el proyecto usa las llaves nuevas y tokens ES256. Sin la llave
  `OPENAI_API_KEY` no publica nada: contesta «No se pudo revisar», que no cuenta como rechazo.
- **App**: la portada de 168 px dentro del grupo (`src/grupos/Portada.tsx`) con «Cambiar» para quien
  administra, el anillo y «Revisando · solo tú la ves» mientras se revisa, y los avisos de rechazada,
  fallo, tope y veto; la hoja con las ocho portadas (`src/grupos/portadas.tsx`, dibujos nuestros sin
  escudos) y «Subir mi foto»; el cuadro (`CaraGrupo`) en la lista, la vista por código y las
  invitaciones; el catálogo de públicos en tarjetas. La foto se recorta al centro a 16:9 y se achica a
  960 × 540 en el teléfono (unos 20 a 80 KB): la original, con su ubicación, no sale de él.
- **Panel**: la sección «Imágenes» (públicos, rechazadas y reportadas) con «Quitar la imagen» y el
  veto de 7, 30 o 90 días; la imagen en el detalle del grupo y en el caso de la bandeja.

Probado: las reglas de la base en SQL (ruta propia sí y ajena no, tope semanal, veto al tercer rechazo
por 7 días, la portada siempre disponible, la foto anterior se sigue viendo mientras se revisa la nueva)
y la app en el navegador con dos cuentas de prueba, de punta a punta hasta la función del servidor.
Lo que queda por probar con la llave puesta: una foto aprobada y una rechazada de verdad.

**Una trampa del entorno de pruebas**: el proxy de red de las sesiones en la nube reemplaza el
encabezado `Authorization` de toda llamada a Supabase con la llave secreta. Desde ahí, ninguna llamada
lleva la sesión de una persona (Auth contesta «missing sub claim»). Para probar la función se publicó
un momento una versión que también leía la sesión de otro encabezado, y se volvió a publicar la limpia.

La llave `OPENAI_API_KEY` quedó en Supabase › Edge Functions › Secrets el 2 de diciembre. Una función
de prueba de un minuto (`probar-filtro`, ya vaciada: contesta 410) mandó una imagen de muestra al filtro
con esa llave: OpenAI contestó 200, `omni-moderation-latest`, sin marcar nada (lo más alto, violencia a
0.0005).

Pendiente:
- Borrar `probar-filtro` desde el panel de Supabase (ya no hace nada).
- El aviso de privacidad nombra a OpenAI como encargado (moderación de imágenes) y los términos llevan
  el deslinde de las imágenes. Se escriben con los textos legales de esta etapa.
- Viaja a los teléfonos en la próxima compilación: `expo-image-picker` y `expo-image-manipulator` son
  piezas nativas, y el permiso de fotos de iOS lleva su texto en `app.json`.

## Pantalla de arranque (validada e implementada el 2 de diciembre de 2026)

Artefacto: `31-pantalla-de-arranque.html`. Respuestas de Braulio: **1 A** (el 23 que rebota, sobre
blanco), **2** solo en el arranque en frío, **3** una actualización por OTA se aplica en la siguiente
apertura, **4** techo de 8 segundos.

Construido:
- `app.json` › `expo-splash-screen`: `assets/arranque.png` (el 23 sacado del trazo del logo, 1056 px,
  fondo transparente), `imageWidth` 132 y fondo blanco. En Android 12+ Expo lo pone a su tamaño
  real en el lienzo de 288 dp, y un 23 de 132 × 84 cabe en el círculo de 192 dp.
- `src/marca/Arranque.tsx`: la capa que sustituye a la imagen del sistema en el mismo lugar y al
  mismo tamaño (`ANCHO_ARRANQUE`, el mismo número que `imageWidth`: si cambia uno, cambia el otro).
  Espera fuentes y sesión; si tarda, late; a los 8 s abre igual. Gesto: aplastón 1.28 × 0.68,
  rebote de 34, toque, reposo y salida hacia arriba al 40 %, en unos 1.03 s. Con «reducir
  movimiento», un fundido de 300 ms. En la web no sale, salvo con `?arranque=1`.
- `src/ui/actualizaciones.ts`: ya no recarga en el acto; baja callada y aplica en la siguiente apertura.

Probado en la web con `?arranque=1`, cuadro por cuadro. Sin sesión, el 23 de la capa se cruza menos
de 200 ms con la caída del logo de la pantalla de entrar (lo que el artefacto ya advertía).
Por ver en los teléfonos: que el relevo no salte de tamaño en Android 12+.

## Ajustes tras la primera compilación con todo (2 de diciembre de 2026)

Revisado en el iPhone. Braulio pidió:
- **Barra**: el sello más abajo, el círculo más chico y el 23 más grande, casi al borde. Ahora es
  un círculo de 56 con el 23 dibujado (el trazo del logo, no texto) a 40 de ancho, que sobresale
  16 del vidrio y queda a 3 de «Inicio».
- **Portadas de la casa en blanco** en la hoja de la imagen: en el iPhone, las casillas medidas
  en porcentaje con `aspectRatio` dentro de la hoja quedaban en cero. Se miden en números con
  `onLayout`.
- **Arranque** (artefacto `32-arranque-e-icono.html`): **C1**, el 23 cae desde arriba, se aplasta,
  rebota y se asienta, en la primera apertura, con sesión y sin ella, en **2.5 s**. Con sesión sube
  encogiéndose; sin sesión viaja al centro de su espacio en la pantalla de entrar, al tamaño de la
  pelota, y ahí sigue (`senalArranque.ts`): un solo 23, nunca dos. La imagen del sistema pasa a
  blanco liso (`assets/arranque.png`, transparente): eso es nativo y llega con la próxima
  compilación; hasta entonces el 23 que pinta el sistema desaparece y entra cayendo.
- **Sin sesión**: **S1, pelota libre**. `Logo23.tsx` ya no es la gelatina: el 23 bota de pared a
  pared y de techo a piso en la franja de arriba de la pantalla de entrar (y de completar el
  perfil), con gravedad y aplastón al tocar el piso. Quieto con «reducir movimiento».
- **Icono**: **I3**, fondo blanco, marco rosa en la orilla y el 23 magenta un 25 % más grande que
  en el artefacto (72.5 de 108). En Android, el marco va en el borde de la zona visible de 72 dp;
  en los teléfonos que recortan en círculo, sus esquinas se pierden, como mostraba el artefacto.
  Es nativo: llega con la próxima compilación.

## La ingesta atorada, horas con segunda fuente y adelantados (2 de diciembre de 2026)

- **La Liga MX no se actualizaba desde el 30 de noviembre** (032): una jornada vieja y vacía chocaba
  con el número provisional de los cuartos. Se borró, y la ingesta limpia sola esos restos.
- **Segunda fuente de horarios** (033, `packages/ingesta/src/cotejo.ts`): en cada pasada completa se
  cotejan con ESPN los partidos de los próximos 14 días (Liga MX, LaLiga, Premier, Serie A y
  Champions). Con un solo candidato claro, hora confirmada y 10 minutos o más de diferencia, se
  corrige, se fija y se anota (`horas_corregidas`, franja de Salud). Si después API-Sports cambia la
  hora que mandaba, la ingesta le vuelve a hacer caso. El panel puede corregir o soltar una hora
  (`admin_corregir_hora`, `admin_soltar_hora`; falta la pantalla). La primera corrida corrigió 12:
  las dos vueltas de semifinales (sábado 21:00 y domingo 20:07) y los 10 de la Jornada 16 de LaLiga.
- **A1, adelantados y aplazados**: a más de 4 días de la mediana de su jornada
  (`partidos.fuera_de_ventana`). Se quedan en su jornada oficial y ahí cuentan, pero no la vuelven
  «en curso»; en el Inicio van aparte con su cierre (chip lima claro) y en la liga con «Adelantado» o
  «Aplazado». LaLiga volvió a la Jornada 15.
- **B, «Hora por confirmar»** (`@jaffett23/reglas` › `horasPorConfirmar`): 3 o más partidos de la
  jornada a la misma hora exacta, a más de 7 días y sin hora fijada.
- **«Cierra en» en lima** en el Inicio, y la jornada elegida en lima.
- **La versión en Yo › Ajustes** (`src/ui/VersionApp.tsx`): el canal y la actualización que corre,
  el motivo si la última falló al arrancar, «Buscar actualización» y «Enviar diagnóstico»
  (`diagnosticos_app`, 034).
- **OTA**: la primera actualización se publicó con `eas-cli` 16 y el iPhone la marcó como fallida;
  con `eas-cli` 28 se baja sin fallos. Publicar siempre con la versión actual de `eas-cli`.

## Textos legales (decisiones del 2 de diciembre de 2026)

Borradores en el documento «Jaffett23 · Textos legales» (https://claude.ai/artifact/WmBWagtYqaqdYoPsCUr5qX):
índice, términos (14 secciones), aviso de privacidad (10), reglas oficiales (14) y notas para las tiendas.
Respuestas de Braulio: español completo e inglés fiel (manda el español); cada partido cierra **al
silbatazo** (como hoy la v2; la v1 cerraba 5 minutos antes); reportes atendidos en menos de **48 horas**;
plazos: diagnósticos 90 días, reportes 2 años, registro de imágenes rechazadas 1 año, cuenta borrada
14 días; **jaffett23.com/borrar-cuenta** (lo exige Google); una cuenta de revisión con correo y
contraseña; los usuarios de la v1 reaceptan al migrar; el domicilio de la v1.
Pendiente al aprobarlos: pasarlos al código (español e inglés), la página de borrar cuenta, la cuenta
de revisión y la reaceptación de la v1.

### Textos legales en el código (2 de diciembre de 2026)

Aprobados sin cambios, salvo un error que se corrigió al pasarlos: los términos decían «tu estado»
y la v2 no tiene tabla por estado.
- `packages/legal` (@jaffett23/legal): los tres textos en español y en inglés, versión 2026-12-v1,
  con una prueba que compara las dos lenguas sección por sección y bloque por bloque.
- App: la pantalla `legal/[cual]` (sin sesión desde el registro, con sesión desde Yo › Ajustes) y la
  capa «Actualizamos los términos» (`TerminosNuevos`) para quien aceptó antes del corte.
- Sitio: /terminos, /privacidad y /reglas (con ?lang=en) y /borrar-cuenta (correo, código y
  confirmación; llama a `solicitar_borrado`).
- Base (035): `config.terminos_material_desde` = 2026-12-03, `terminos_pendientes()` y
  `aceptar_terminos()`.
- Pendiente de Braulio: la plantilla «Magic Link» de Supabase con el código (en
  docs/etapa-4/02-configurar-acceso.md), para que /borrar-cuenta mande el código y no un enlace.

### Migración de la v1 (2 de diciembre de 2026)

Ensayo hecho en la v2: 24 cuentas nuevas, 2 fusiones, 2,757 predicciones y 2,578 puntos iguales a
la v1 partido por partido; `deshacer()` probado. Decisiones y resultado en `33-migracion-v1.md`.

### 3 de diciembre de 2026

- **Último en pie, cerrado para todos** hasta que todos lo puedan jugar al mismo tiempo (036): la
  fila `ultimo_en_pie` de `funciones_activas` en false. La base rechaza elegir y crear grupos de
  Último en pie (`uep_cerrado`) y no manda el recordatorio; la app enseña «Pronto · Arranca para
  todos al mismo tiempo». Se abre con un `update` de esa fila, sin compilar ni publicar.
- **Todos sin Chispas el día del lanzamiento**: `migracion_v1.sin_chispas('todos sin chispas')`,
  paso 4 del relevo (supabase/migracion-v1/LEEME.md). Ensayada dentro de una transacción deshecha.
- **Grupos de prueba borrados** («Prueba» ×2 y «La de la oficina») y nombres nuevos conservados
  para el relevo (`migracion_v1.ajustes_grupo`). Imágenes de grupo: la portada por defecto.
- **El hueco al abrir una pestaña** era el «jalar para recargar»: react-query vuelve a pedir los
  datos al abrir, `refreshing={isRefetching}` encendía el girador sin que nadie jalara y iOS
  empujaba el contenido. Ahora gira solo al jalar (`ui/recarga.ts`), en las ocho pantallas.
- **La cuenta de revisión de Apple y Google** (037): correo y contraseña, juega como cualquiera y
  no compite con nadie. Su país es «ZZ · Revisión», inactivo, así que ninguna tabla por país la
  cuenta; no sale al buscar ni en «Quizá los conozcas», y sus grupos son privados aunque pida
  público. Se crea o se restaura a mano con `crear_cuenta_revision(correo, contraseña)` en el SQL
  Editor —la contraseña solo se escribe ahí—, y correrla otra vez la deja lista si un revisor la
  borró. Ensayada: 3 puntos calificados, fuera de la tabla de México (11 filas sin ella), su propia
  tabla con una sola fila, búsqueda «no_encontrado» y grupo privado.
- **Android firma con la llave de subida de la v1.** La v2 comparte `com.jaffett23.app` con la v1
  y Play solo acepta la llave de subida registrada (SHA-256 `CB:50:E6:43…C7:FB:0A:1F`); EAS había
  generado una propia (`B0:69:EF:C1…32:6C:F5:F0`) al compilar la primera vez. Braulio subió el
  keystore de la v1 en expo.dev → Credentials → Android, como «Llave de subida v1», predeterminada
  (el formulario pide terminación `.jks`: basta una copia renombrada). El `versionCode` remoto de
  EAS pasó de 1 a 19: la v1 ya publicó el 2 y `production` autoincrementa, así que la primera
  compilación para Play sale con 20. Una app de prueba de la v2 ya instalada en Android se
  desinstala una vez: cambia la firma.
- **Notificaciones en Android, probadas en un Samsung real el 3 de diciembre de 2026**: la
  compilación `preview` de EAS, la credencial FCM V1 del proyecto de Firebase `jaffett23quinielas`
  (subida a Expo el 1 de diciembre), el permiso y el alta del teléfono. Un aviso de prueba mandado
  por Expo: ticket y recibo `ok`, llegó, sonó y al tocarlo abrió Pronos. Falta leer los recibos de
  Expo en el servidor (hoy solo se lee el ticket).
- **Los recibos de las notificaciones** (038): el servidor ya no se queda en el ticket de Expo
  («lo recibí»). Cada ticket se apunta con su teléfono y sus avisos (`avisos_recibos`), y a los
  quince minutos la corrida pide el recibo («Apple o Firebase lo entregaron»). `ok` devuelve el
  teléfono a cero errores; `DeviceNotRegistered` lo da de baja; cualquier otra falla
  —credenciales, tamaño, ritmo— NO castiga al teléfono y sale en los errores de la corrida. Un
  aviso queda en `error` solo si no llegó a ninguno de sus teléfonos. Ensayado en la base en un
  bloque deshecho y con dos pruebas nuevas en `packages/ingesta`.
- **La incidencia también suena en el teléfono de quien administra** (039): liga sin ingesta buena
  en 30 minutos con partidos en juego, tres corridas seguidas con error o el cupo arriba del 85 %.
  Es un aviso urgente (a cualquier hora, fuera del tope de tres), uno por incidencia cada 6 horas;
  el correo de la 026 sigue igual. Límite conocido: lo manda la propia corrida, así que si se cae
  la corrida entera no avisa nadie.
- **Corregir la hora desde el panel**: en Partidos, junto a corregir el marcador. Un campo de fecha
  y hora de la Ciudad de México (`deCampo`/`paraCampo` en `lib/panel-textos.ts`, con el desfase
  preguntado a Intl), solo para partidos programados; queda fijada, enseña lo que dice el
  proveedor y se suelta con su acción. La base ya lo hacía desde la 033 (`admin_corregir_hora`).
  No es pantalla nueva: es una acción más con el componente `Accion` de siempre.
- **Pozo Social** (040), decidido por Braulio el 3 de diciembre de 2026 sobre
  `docs/etapa-5/34-pozo-social.html`: variante B (la franja y el premio dentro de la pestaña
  Jornada) con la píldora de la C en la cabecera del grupo, que abre la hoja para armar y entrar.
  Solo por jornada; cuota de 10 a 200 Chispas de 10 en 10; **un solo reparto**: 60 · 30 · 10 con
  tres o más dentro y todo al primero con dos («más de tres» se leyó como «tres o más»); con
  menos de dos se cancela y se devuelve. Solo grupos de quiniela, públicos o privados. Lo arma
  quien administra, entrar es opcional (tampoco entra solo quien lo arma), cierra con el primer
  partido de la jornada, los empates juntan sus casillas y las parten, y lo que sobra del
  redondeo va al mejor colocado. Nadie arranca con saldo de regalo. **Solo Chispas ganadas**:
  todo asiento va con origen `ganada`; nunca Coin ni equivalente en dinero. Quien sale del grupo
  antes del cierre recupera su cuota; después del cierre sigue en el pozo. Un grupo que se borra
  devuelve lo no repartido. `pozos_resolver()` corre en cada pasada de la ingesta; la regla del
  reparto está dos veces a propósito —en la base, que paga, y en `packages/reglas/src/pozo.ts`,
  que enseña «si terminara ahora»— y el caso del ensayo está en las pruebas de las dos. Avisos:
  al armarse (familia social), al cobrar (resultado) y al cancelarse. Interruptor `pozo` en
  `funciones_activas`. Los grupos automáticos por liga y país se descartaron: las tablas ya lo
  cubren. **Textos legales** (3 de diciembre, aprobado por Braulio como cambio MENOR, versión
  2026-12-v2, sin reaceptación): términos §4 y §5 y reglas §13 y §14 nombran el pozo; «no se
  transfieren» lleva la excepción del reparto.
  Riesgo anotado: dos cuentas de la misma persona pueden pasarse Chispas por un pozo de dos;
  solo mueve Chispas ganadas, que no compran nada con valor.

### Las actualizaciones por OTA salían sin las variables públicas (3 de diciembre de 2026)

Con `eas update --environment preview` (eas-cli 28) el paquete NO lee `apps/movil/.env`: solo las
variables dadas de alta en Expo para ese entorno, y no había ninguna. Todas las actualizaciones
tronaban al arrancar con «Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_LLAVE» y el
teléfono volvía a la versión integrada sin decir nada (lo enseñó «Enviar diagnóstico»). Arreglo:
las dos variables públicas se dieron de alta en Expo para preview, production y development.
**Después de publicar, se comprueba que el paquete lleve la URL de Supabase** antes de avisar.

## La portada del sitio (4 de diciembre de 2026)

Braulio eligió entre las tres variantes de `35-portada-sitio.html`:

- **Variante B, «La app»**: el teléfono con el Inicio, los avisos alrededor y las tiendas.
- **El botón principal manda a la tienda.** Van las insignias oficiales de Apple (es-MX) y de Google Play (es-419), sin redibujar, en `apps/sitio/public/tiendas/`.
- **La app web vive en el mismo dominio, en `/app`.** Mientras no exista, la portada no la ofrece: se enciende con `APP_WEB.lista` en `apps/sitio/lib/portada-textos.ts`, que prende a la vez «Jugar en la web» y «Entrar».
- **El Pozo Social sale en la portada**, con la nota de que las Chispas no se compran, no se cambian por dinero y no son un premio.

Los textos viven en `apps/sitio/lib/portada-textos.ts`; el JSX no lleva ninguno. El sitio sigue con `noindex` hasta el día del cambio de dominio.

**Pendiente de decidir:** en la v1, `jaffett23.com/app` es la dirección impresa en el anuncio de la App Store (manda a la tienda desde un aparato de Apple). Al pasar la app web a `/app` hay que conservar ese comportamiento para los teléfonos.

## Las páginas por liga (4 de diciembre de 2026)

Braulio eligió entre las tres variantes de `36-paginas-por-liga.html`:

- **Variante B, «Juega aquí»**: los partidos abiertos se llenan en la misma página y una barra manda a la tienda.
- **Se conservan las direcciones de la v1**: `/quiniela-nfl`, `/quiniela-liga-mx`, `/quiniela-laliga`, `/quiniela-premier-league`, `/quiniela-serie-a` y `/quiniela-champions-league`. `/champions` redirige a la suya; `/quiniela-ligue-1` (liga que la v2 no trae) va a la portada.
- **No se enseña la tabla de jugadores** a quien no tiene cuenta.
- **Sí se enseña lo que puso Pronos**, solo en los partidos que ya empezaron.

Lo que se llena en la página es de **práctica**: vive en el navegador y no llega a ninguna cuenta. La página lo dice («Aquí es de práctica y no se guarda»); no se promete que los marcadores esperan en la app, porque no es cierto.

Los datos salen de `liga_publica(clave)` (migración 041), que anon puede llamar: junta lo que ya era público y añade el marcador de Pronos solo con `inicia_en <= now()`. La página es estática y se refresca cada dos minutos. La regla de títulos y descripciones es `apps/sitio/lib/ligas-publicas.ts`, con pruebas.

En la NFL no hay teclas de más y menos: el marcador se escribe.

## Inicio ordenado por cierre, y el icono de Android sin marco (4 de diciembre de 2026)

- **Las ligas de Inicio van por el cierre más próximo** (pedido de Braulio). La regla es `ordenarPorCierre` en `@jaffett23/reglas`: cuenta el cierre de la jornada o el de un adelantado o aplazado, el que llegue antes; un cierre pasado no cuenta; las ligas sin cierre van al final en el orden del catálogo. Vale para Quinielas y para Último en pie.
- **El icono adaptable de Android pierde el marco**: `assets/icono-android.png` es solo el 23 magenta. **No sale por actualización: entra en la siguiente compilación de Android**, y no se compila solo por esto.
- **«Apertura - Semi-finals»**: el proveedor antepuso el torneo a la fase y la jornada se guardó con ese nombre. `rondaFutbol` ya lo separa («Semifinales», con la clave intacta) y las dos jornadas guardadas así se corrigieron en la base.

## La app web vive en /app, dentro del sitio

- **Es la misma app de Expo, exportada para navegador**, no una segunda app. `apps/sitio/scripts/app-web.mjs`
  corre antes de `next build`, exporta `apps/movil` a `apps/sitio/public/app` (fuera del repositorio) y
  aborta si el paquete no lleva la dirección de la base. La dirección base la dice
  `experiments.baseUrl: "/app"` en `apps/movil/app.json`; no afecta a iOS ni a Android.
- **Cualquier ruta bajo /app que no sea un archivo es su `index.html`** (el `fallback` de
  `next.config.ts`): la app es de una sola página y sus rutas las resuelve ella.
- **`/app` exacto, en un teléfono, va a la tienda** (iPhone a la App Store, Android de teléfono a
  Google Play); una computadora, una tableta o un rastreador abren la web. Lo decide
  `lib/app-destino.ts`, puro y con pruebas; lo aplica `proxy.ts` con un 307. Una ruta interior nunca
  se redirige: ahí aterriza el regreso de Google y de Apple.
- **El regreso de Google y Apple en la web es `<origen>/app/`**, y esa dirección tiene que estar en
  la lista de redirecciones permitidas de Supabase Auth.
- **En pantalla grande, la variante B: barra lateral** (elegida por Braulio el 4 de diciembre de 2026,
  `docs/etapa-5/37-app-web-escritorio.html`). Solo en la web y desde 900 de ancho (`ui/pantalla.ts`):
  la barra de abajo se vuelve un riel a la izquierda (`ui/BarraLateral.tsx`) con la marca, las cinco
  secciones escritas —Inicio primero—, los avisos y la tarjeta «Llévala contigo» con las dos tiendas.
  Las pantallas no cambian: siguen en su columna de 520. La campana de Inicio se quita ahí porque
  ya está en el riel. Por debajo de 900, la app es la del teléfono.
- **La app web invita a descargar la app** (decidido el mismo día): la tarjeta del riel.
- **Ya se anuncia**: `APP_WEB.lista` está en `true`, así que la portada enseña «Entrar» y «Jugar en
  la web».

## Capturas de la ficha y tarjeta del clip (4 de diciembre de 2026)

- **Seis capturas × tres variantes** (A marcador, B 23, C tinta, las mismas familias que el encabezado) en
  `marca/tienda-apple/capturas/`, 1206 × 2622 (medida de 6,1" y 6,3"), comparativa en `comparativa-capturas.png`.
  Son la **interfaz real de la app (web, 402 × 827 a 3×)** con la barra de estado y la isla dibujadas aparte.
  Cómo se hicieron y cómo repetirlas: `scripts/tienda-capturas/LEEME.md`.
- **Datos:** partidos, equipos y marcadores finales son reales; la persona, los marcadores llenados, los grupos y
  los amigos son inventados. **El partido «en juego» de la captura 3 es un partido real con marcador inventado.**
  Las razones de Pronos son genéricas, sin cifras de los equipos.
- **No probado en un iPhone:** son capturas de la web; falta cotejarlas con la app nativa antes de subirlas.
- **Clip de App:** tres variantes de la imagen de la tarjeta (1800 × 1200) en `marca/tienda-apple/clip/`. **El clip
  en sí no existe**: App Store Connect pide una compilación con un clip, y eso es un objetivo nativo nuevo (otra
  compilación, y Expo SDK 58 no lo trae de fábrica: sin verificar). Antes de decidir hay que pesar si vale una compilación.

**Decidido por Braulio el 4 de diciembre de 2026:**

1. **Capturas: variante C (tinta).** Se suben `marca/tienda-apple/capturas/1…6-*-c.png`.
2. **El marcador en vivo simulado de la captura 3 se queda** (partido real, marcador inventado).
3. **El clip de App entra en la última compilación que se haga antes de mandar la app a revisión**, no en una aparte. Pendiente entonces: el objetivo nativo, el `apple-app-site-association` y elegir la variante de la imagen de la tarjeta (A, B o C).

## Información de la app en App Store Connect (4 de diciembre de 2026)

- **Derechos sobre el contenido: «Sí, tiene los derechos necesarios sobre su contenido de terceros»** (cambiado por Braulio). La app muestra noticias con titular, fuente y foto acreditada, y datos de API-Sports y ESPN; contestar «No» sería inexacto. **Sin verificar:** con qué licencia se muestran las fotos de las noticias; si Apple pide documentos, ese es el punto débil (la salida es quitar la foto y dejar titular, fuente y enlace).
- Nombre «Jaffett23 · Quinielas» (21/30), subtítulo «Predice el marcador exacto» (26/30), categoría Deportes, clasificación **18+**, contrato de licencia estándar de Apple: se quedan.
- **Encriptación:** `ITSAppUsesNonExemptEncryption: false` ya está en `app.json`; no se sube documentación.

## Privacidad de la app en App Store Connect (4 de diciembre de 2026)

Se cotejó la declaración de la v1 contra `packages/legal` (aviso de privacidad v2) y el código. Correcciones:

1. **Quitada «Ubicación aproximada»**: el aviso dice «no usamos tu ubicación»; el país lo elige la persona.
2. **«Interacción con el producto»: vinculada, para «Funcionalidad de la app»** (antes: no vinculada, «Análisis de datos»). Predicciones, puntos y estadísticas están atados a la cuenta y no hay analítica. Sin rastreo.
3. **Agregado «Otros datos de diagnóstico»** (vinculado, funcionalidad): «Enviar diagnóstico» (`enviar_diagnostico`) transmite versión, sistema y registro de actualizaciones, ligado al usuario.
4. **Agregado «Otro contenido del usuario»** (vinculado, funcionalidad): nombres de usuario y de grupo que otros ven.
- Se mantienen: correo, ID de usuario, ID del dispositivo (token de notificaciones), fotos (imagen de grupo) y otros datos (fecha de nacimiento, país), todos vinculados y para funcionalidad. **Ningún dato se usa para rastrear.**
- **Orden decidido por Braulio: se manda a revisión DESPUÉS del relevo.** Así `jaffett23.com/privacidad` (URL de privacidad) y `/reglas` (URL de soporte) ya sirven los textos de la v2 cuando Apple los abre. Hoy sirven los de la v1 (comprobado: sin OpenAI, Pronos ni Blobatar). **No mandar a revisión antes de verificar que esas dos URL muestran la v2.**

**Corrección del 4 de diciembre de 2026: el clip de App se aplaza a la 2.1** (decidido por Braulio, a propuesta de este asistente). Sustituye lo decidido arriba sobre meterlo en la última compilación de la 2.0.0.

## El relevo y el envío a revisión (4 y 5 de diciembre de 2026)

**Decidido por Braulio: el relevo se adelantó al 4 de diciembre de 2026** (la meta era fines de
febrero o marzo de 2027). Se hizo siguiendo `38-cambio-de-dominio.md` y el LEEME de la
migración; el registro completo, con cifras y lo que quedó sin verificar, está en
`39-relevo-4-dic-2026.md`.

- Migración de verdad: 2,587 puntos iguales a la v1 y 0 partidos con diferencia. Todos en cero
  Chispas.
- **Último en pie se abrió el mismo día, en cero** (043): cada edición arranca en su primera
  jornada sin partidos empezados; la NFL en la 18, la Liga MX con el próximo torneo.
- Se cumplió el orden decidido arriba: antes de mandar a revisión se comprobó que
  `jaffett23.com/privacidad` y `/reglas` ya sirven los textos de la v2.
- iOS 2.0.0 (3) enviada a revisión en la madrugada del 5 de diciembre (UTC), con **liberación
  manual**: la publica Braulio cuando Apple apruebe.
- Capturas: variante C en iPhone; en iPad de 13", seis hechas con el mismo arnés, porque Apple
  las pidió al ver `supportsTablet: true`.

## Apple rechaza la 2.0.0 (3) y cómo se arregla (5 de diciembre de 2026)

Revisada en un iPad Air (5.ª generación). Dos motivos, **los dos de la ficha**: no hace falta otra
compilación, se arregla en App Store Connect y se vuelve a enviar.

1. **2.3.3 · Las capturas de iPhone de 6.5" no enseñan la versión actual.** La variante C se hizo a
   1206 × 2622 (iPhone de 6.3"); en el espacio de 6.5" seguían las de la v1. Se generaron las seis
   de la variante C en **6.5" (1284 × 2778)** y en **6.9" (1320 × 2868)** con el mismo compositor
   (`componer.mjs` acepta `ANCHO`, `ALTO` y `VARIANTES`), en `marca/tienda-apple/capturas/iphone-6.5/`
   y `iphone-6.9/`. Se suben por «Ver todos los tamaños en el gestor de contenido» y se quitan las de
   la v1.
2. **1.5 · La URL de soporte (`/reglas`) no es una página de soporte.** Se hizo
   **`jaffett23.com/ayuda`** (`?lang=en` en inglés): el correo `ayuda@jaffett23.com` con botón,
   qué mandar para que se pueda ayudar, «Enviar diagnóstico», y las preguntas de siempre (costo,
   cierre, puntos, el código que no llega, reportar y bloquear, avisos, usuario y país, borrar la
   cuenta, edad). Usa la plantilla de los textos legales, sin diseño nuevo, por eso no pasó por
   artefacto de tres variantes; los textos, en `apps/sitio/lib/ayuda-textos.ts`, con su prueba. Va
   también en el pie de la portada y en el mapa del sitio. **La URL de soporte pasa a ser
   `https://jaffett23.com/ayuda`.** Probada a 390 px en el navegador, en los dos idiomas.

Apple ofreció aprobarla como «Bug Fix Submission» y dejar el arreglo para la siguiente versión.
No se usó: los dos arreglos son de la ficha y salen hoy.

## La 2.0.0 en la App Store, el aviso y el correo del lanzamiento (5 de diciembre de 2026)

- **Apple aprobó** la 2.0.0 (3) al reenviarla con las capturas nuevas y `/ayuda`, y **Braulio la
  publicó** el mismo día (liberación manual).
- **Braulio pidió** un correo a todos con tres puntos (la actualización, Último en pie y uno a
  elegir) y una notificación. El tercero elegido: **«Todo lo tuyo se vino contigo»** (puntos,
  grupos, amigos y reconocimientos migrados; la Ligue 1 no; Chispas en cero), porque es lo que
  más le importa a quien viene de la v1.
- **El correo va solo a quien aceptó correos** (16 de 27): decisión de la sesión, por la casilla
  del registro. Si Braulio quiere mandarlo a las 27 como aviso de servicio, se decide y se
  escribe aquí.
- **El aviso** salió por la cola de siempre (`avisos_log`, familia `uep`, clave
  `novedad-2.0.0-uep`): 1 sonó, 26 esperan en la campana.
- **Probado:** el correo a 390 px en Chromium (vista en `marca/correos/`); el conteo de
  destinatarios con la misma consulta del SQL Editor; el aviso, en la base después de la pasada
  de las 17:35. **Sin probar:** cómo se ve el correo en Gmail y en Mail de iPhone, y que el aviso
  se vea en la campana de otra cuenta.
- Registro completo: `docs/etapa-5/40-lanzamiento-ios-2.0.0.md`.


## Pronos juega Último en pie (7 de diciembre de 2026)

Braulio eligió la **opción 1 de tres** («Pronos como un jugador más»; las otras eran «jefe final»
fuera de la tabla y varias versiones de Pronos con estilos rivales). Sin pantalla nueva: Pronos ya
sale en la tabla del país y en la de los grupos (`es_ia`), así que no pasó por artefacto.

- **Cómo elige:** el favorito más claro que todavía tenga libre, por **probabilidad de ganar** (el
  empate cuesta vida). Primero la línea del mercado sin margen; sin línea, la predicción del
  proveedor. Es avaro a propósito: no guarda equipos fuertes. Regla pura en
  `packages/reglas/src/pronos-uep.ts`, con 15 pruebas.
- **Cuándo:** una vez por jornada, sin cambiarla después. La ventana se abre a 24 horas del primer
  partido por jugar; espera a tener datos de todos los partidos salvo que falten 12 horas o menos.
  A los partidos sin línea se les pide una vez por hora dentro de la ventana (unas 10 a 16
  peticiones por liga y jornada, contra un cupo de 7,500 al día).
- **Reglas iguales a las de cualquiera:** el cuerpo de `elegir_ultimo_en_pie` pasó a
  `uep_elegir_por(usuario, …)` (migración **045**) y la app y Pronos eligen por la misma función:
  cierre, vidas, equipo repetido y ciclo nuevo los decide Postgres.
- **Nunca es espectador:** en una edición ya empezada espera a su jornada de arranque
  (`coalesce(arranca, primera)`) o a la siguiente edición. Con lo que había el 7 de diciembre:
  NFL desde la Semana 18, Serie A desde la 15, LaLiga desde la 16 y Premier desde la 20
  (edición 2). Excepción: un grupo con Pronos que ya arrancó, porque ahí ya cuenta y no elegir le
  cuesta vidas.
- **País:** sale en la tabla de **México**, su país, igual que en la quiniela. **Grupos:** en los
  de Último en pie con Pronos (`grupos.con_ia`). Sin «Corazón en pie»: `otorgar_logros` ya lo excluye.
- **Pendiente de medir:** si al ir siempre por el favorito se queda sin equipos fuertes a media
  edición. Es el riesgo que aceptó la opción 1.


## La ficha de un partido sin empezar abre en la previa (7 de diciembre de 2026)

Lo pidió Braulio. Una acción dentro de una pantalla que ya existe, así que no pasó por artefacto.

- **Sin empezar** (`abierto()`: programado o pospuesto y antes de su hora), la ficha abre en
  «Previa», desde cualquier lugar: la liga, En vivo y Pronos. **Ya empezado o terminado**, abre
  donde antes: «Tu marcador» en la liga y en Pronos, «Partido» en En vivo.
- Reemplaza la regla de En vivo de la etapa 4 («en "Tu marcador" si aún no lo llenaste»): ahora
  la previa va primero aunque falte tu marcador, y llenarlo es un toque más.
- Está en `Cuerpo` de `apps/movil/src/liga/FichaPartido.tsx`; En vivo pasa `inicial="partido"`.
- Probado en el navegador a 390 px con el arnés de `scripts/tienda-capturas` (respuestas simuladas,
  sin cuentas): un final abre en «Tu marcador»; un partido sin marcador y otro con marcador, los
  dos sin empezar, abren en «Previa». No se probó En vivo ni Pronos por separado (el valor es fijo)
  ni en un teléfono.


## Pronos: los partidos de dos en dos (7 de diciembre de 2026)

Lo pidió Braulio, para que los retos de Chispas queden más cerca. Cambia cómo se acomoda una
lista dentro de una pantalla que ya existe, así que no pasó por artefacto.

- **`RejillaPartidos`** acomoda los partidos de dos en dos en un solo vidrio, con una línea entre
  columnas y otra entre renglones (un vidrio por tarjeta serían diez desenfoques). Con número
  impar, la última celda queda vacía.
- **`TarjetaPartido`** reemplaza a `FilaPartido`: arriba los equipos; en medio la hora, el minuto
  con el marcador real, o el final; abajo tu marcador (lima) y el de Pronos (noche) o su candado.
  La columna de quien se lo llevó queda enmarcada, como antes. Se quitaron el renglón «Te lo
  llevas» (lo dice el marco) y la hora junto al candado (ya está arriba). Textos cortos nuevos en
  `t.pronos.corto` («Ya llenó», «Aún no llena», «No jugó»).
- **La razón de Pronos pasó a la ficha**: `FichaPartido` recibe `razonPronos` y la enseña debajo
  de «Pronos y tus amigos» cuando el partido ya cerró. Solo la pasa la pestaña de Pronos.
- **Medido a 390 px** con el arnés de `scripts/tienda-capturas` (respuestas simuladas, sin
  cuentas): una jornada cerrada de LaLiga con 10 partidos pasó de 1,709 px a 594 px de lista, y
  los retos de y = 2,223 a y = 1,104. Una jornada mezclada de 7 partidos (finales, en juego,
  candado, sin llenar, Pronos sin llenar), de 858 a 475 px. Probado también con la NFL (marcadores
  de dos cifras y «3C 08:12») y la ficha con la razón. No se probó en un teléfono.


## Amigos: de dos en dos (7 de diciembre de 2026)

Lo pidió Braulio. Cambia cómo se acomoda una lista dentro de una pantalla que ya existe, así que
no pasó por artefacto; sigue el mismo patrón que los partidos de Pronos.

- **`RejillaAmigos`** (en `apps/movil/src/amigos/Amigos.tsx`) pone a los amigos de dos en dos en
  un solo vidrio, con una línea entre columnas y otra entre renglones. Con número impar, la última
  celda queda vacía. Antes cada amigo era su propio vidrio a todo lo ancho.
- **La tarjeta se acomodó a media pantalla:** arriba el Blobatar (36) y la diferencia de puntos
  contigo; luego el usuario, puntos y exactos, la barra del cara a cara y su marcador. «Aún no
  coinciden en una jornada terminada» cabe en dos renglones. Al tocarla se tiñe y abre la misma
  hoja de antes.
- Solicitudes, Agregar, sugerencias y enviadas no cambiaron.
- **Probado a 390 px** con el arnés de `scripts/tienda-capturas` (respuestas simuladas, sin
  cuentas): 7 amigos (uno que no juega la liga, uno con usuario de 20 letras y 1,234 puntos, dos
  sin jornadas juntos) quedan en 4 renglones de 142 a 158 px; la hoja del cara a cara abre al
  tocar. No se probó en un teléfono.


## La final de la Liga MX, cargada a mano (7 de diciembre de 2026)

Lo pidió Braulio para que la gente deje su marcador antes de que API-Sports publique la final.

- **Horarios oficiales de la Liga MX** (publicados ese día): ida jueves 10 a las 20:00 (CDMX) en el
  Banorte, Cruz Azul contra Chivas; vuelta domingo 13 a las 20:07 en el Akron. Chivas cierra en
  casa por ser 1.º de la tabla (pasó a la final por posición, 1-1 global con Monterrey). ESPN tiene
  las mismas horas como confirmadas.
- **050 · la ingesta adopta lo cargado a mano.** Sin ella, la ingesta habría metido los dos
  partidos otra vez, duplicados, cuando los publicara API-Sports, y cada pasada le habría puesto a
  la jornada un número negativo. Ahora el renumerado provisional solo toca jornadas que el
  proveedor conoce, y una jornada o un partido nuevos del proveedor adoptan antes la fila hecha a
  mano (jornada: misma temporada y nombre; partido: misma liga, local y visitante, a menos de 10
  días; las dos sin número del proveedor). Desde ahí manda el proveedor, y el cotejo con ESPN.
- **La carga** es `supabase/a-mano/2026-12-07-final-liga-mx-apertura-2026.sql`: jornada 20
  «Final» (id 176) y partidos 1920 y 1921, sin número del proveedor.
- **Ensayado en una transacción que se deshizo**: tras la carga, una pasada sin la final deja las
  jornadas 1 a 20 y los dos partidos; una pasada con la final adopta jornada y partidos (cero
  duplicados) y toma la hora del proveedor; otra pasada igual, cero cambios.
- **Mientras no se adopten**, Pronos no los llena y el marcador en vivo no llega: las dos cosas
  dependen del número del proveedor. Si el jueves a mediodía siguen sin adoptarse, hay que
  decidir otra salida.

## El icono de iOS también pierde el marco (7 de diciembre de 2026)

- **Pedido de Braulio**: el logo debía quedar sin el marco rosa, y la 2.0.0 de iOS lo seguía
  enseñando. La causa: el 4 de diciembre solo se cambió `icono-android.png`; `icono.png` (el de
  iOS, la App Store y el icono de respaldo de Android) se quedó con el marco de I3, y ninguna
  compilación de iOS ni de Android se ha hecho desde entonces.
- **`assets/icono.png` es ahora el mismo 23 magenta sobre blanco, sin marco**, en el mismo lugar
  y al mismo tamaño que tenía (690 de 1024, centrado). No es diseño nuevo: es I3 sin la orilla,
  igual que Android. Sin transparencia, como pide Apple.
- **Es nativo: llega con la siguiente compilación (la 2.1.0)**, en las dos tiendas. El icono de
  512 de la ficha de Google Play no sale de la compilación: se sube a mano.

## La ficha de Google Play al día con la v2 (7 de diciembre de 2026)

- **Descripciones:** breve y completa reescritas con Último en pie, «De visita», las bajas de la NFL y las
  tablas de amigos; fuera la Ligue 1 y «tu estado», que la v2 no tiene; sin Coin ni compras.
- **Capturas:** las seis de la App Store (variante C) con marco de Android, a 1080 × 2160
  (`marca/tienda-play/capturas/`).
- **Gráfico de funciones:** tres variantes en `marca/tienda-play/comparativa.png`. **Elegida por Braulio el
  7 de diciembre de 2026: A · La jornada** (claro, «Predice. Sobrevive. Gánale a Pronos.», marcador y
  tarjeta de Último en pie). Se sube `marca/tienda-play/play-grafico-a.png`.
