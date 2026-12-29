# Estado

Qué está hecho, qué falta y qué sigue abierto. **Foto del 5 de diciembre de 2026 por la tarde:
la 2.0.0 de iOS ya está en la App Store.** Este
documento envejece rápido: antes de fiarse de una línea, se mira el código o `git log`. El
detalle de cada pantalla, con lo que se probó, está en `docs/etapa-4/decisiones.md` y
`docs/etapa-5/decisiones.md`.

Meta original: publicar la 2.0.0 en las dos tiendas y hacer el relevo entre fines de febrero y
marzo de 2027. **Braulio lo adelantó: el relevo se hizo el 4 de diciembre de 2026** y la 2.0.0
de iOS se **publicó en la App Store el 5 de diciembre** (rechazada una vez por la ficha,
aprobada al reenviar). Los registros, con cifras: `docs/etapa-5/39-relevo-4-dic-2026.md` y
`docs/etapa-5/40-lanzamiento-ios-2.0.0.md`.

## En una mirada

| Etapa | Qué es | Estado |
|---|---|---|
| 1 | Alcance, proveedores, viabilidad legal | Cerrada (28 de noviembre de 2026) |
| 2 | Stack, modelo de datos, esqueleto | Cerrada (28 de noviembre) |
| 3 | Sistema de diseño | Cerrada (28 de noviembre) |
| 4 | Las pantallas, el panel, los avisos | Cerrada (1 de diciembre) |
| 5 | Imagen de grupo, arranque, legales, migración, pozo, sitio, app web, tiendas | **En curso**: relevo hecho el 4 de diciembre, iOS publicada el 5; falta Android en Play |

Pruebas en verde: reglas 122, ingesta 54, legal 4 y sitio 19.

## Hecho

**La app** (iOS, Android y web)

- Acceso: registro en cuatro pasos con código, Google, Apple y recuperar contraseña por código.
- Inicio: lo urgente primero, ligas ordenadas por cierre, adelantados y aplazados aparte.
- Dentro de una liga: Partidos · Tabla · Liga, la ficha del partido con sus pestañas, la previa.
- Último en pie por dentro, con ediciones y espectadores. **Abierto para todos desde el 4 de
  diciembre de 2026, en cero** (043, `uep_arrancar`): oficial es solo quien
  elige en la primera jornada de la edición (087, 22 de diciembre); los demás, espectadores.
- Grupos: crear por pasos, código, catálogo de públicos, tabla, jornada, miembros, sacar con
  seis candados, imagen de grupo con filtro y el Pozo Social.
- En vivo: el Escenario, lo que sigue y las noticias.
- Pronos: el duelo, los retos y el resumen.
- Yo: resumen, amigos con cara a cara, la tienda con 42 accesorios, ajustes, la cuenta
  (cambiar usuario, descargar datos, borrar con 14 días), bloqueados y reportes.
- Reportar y bloquear, la ficha de la persona.
- Notificaciones con bandeja, seis interruptores, tope y horario. **Probadas en un iPhone y
  en un Samsung reales.**
- El arranque con el 23, las actualizaciones calladas, la versión y «Enviar diagnóstico».
- Textos legales en español e inglés, versión 2026-12-v2, y «Actualizamos los términos».
- La app web en `/app`, con el riel de escritorio desde 900 px.

**El sitio**

- La portada, las seis páginas por liga jugables de práctica, los tres legales y
  `/borrar-cuenta`.
- El panel completo: Bandeja, Grupos, Cuentas, Imágenes, Salud, Partidos (corregir marcador,
  hora y jornada), Chispas, Tienda, Retos, Noticias y Auditoría.

**El servidor**

- La ingesta cada 5 minutos y cada 6 horas, con detalle, posiciones, noticias, Pronos,
  retos, logros, pozos, avisos con recibos, incidencias por correo y por push.
- La segunda fuente de horas (ESPN).
- La Edge Function del filtro de imágenes, con su llave puesta.
- 43 migraciones aplicadas.

**El relevo (4 de diciembre de 2026)**

- Migración de verdad: 25 cuentas nuevas, 2 fusiones y 1 omitida; 2,818 predicciones;
  **2,587 puntos iguales a la v1 y 0 partidos con diferencia**. Todos en cero Chispas.
- `jaffett23.com` y `www` apuntan a la v2; `SITIO_URL` puesta; Supabase Auth con el dominio
  final; acceso probado por Braulio con correo, Google y Apple.
- La v1: crones apagados y base congelada en solo lectura. `beta.jaffett23.com` sigue en la v1.
- La ingesta de la v2 corre sola en producción (comprobado en `ingesta_corridas`).
- El ensayo del 2 de diciembre (24 cuentas, 2,757 predicciones, 2,578 puntos) queda como
  antecedente.

**Las tiendas**

- Android: llave de subida de la v1 en Expo; compilación con `versionCode` 20 en la prueba
  cerrada (canal `production`). Más de 12 probadores desde el 26 de noviembre.
- iPhone: **2.0.0 (3), perfil `production`, commit `fcfe455`, publicada en la App Store el 5
  de diciembre de 2026** (liberación manual, por Braulio). Lleva el arranque en blanco liso.
  Capturas de iPhone (variante C) y de iPad de 13" subidas.
- Ficha de Apple: imágenes de encabezado y de búsqueda subidas, texto promocional puesto,
  China continental quitada de la disponibilidad. Los textos de la ficha, en
  `marca/tienda-apple/ficha-2.0.0.txt`.
- La cuenta de revisión para Apple y Google (037), comprobada el 4 de diciembre.
- Supabase Auth: Site URL `https://jaffett23.com`, redirecciones `jaffett23://**` y las `/app/`,
  sin `exp://**` ni `localhost`; la plantilla «Magic Link» con el código.

## En curso

**La revisión de Apple de la 2.0.0**: ✔ aprobada y publicada el 5 de diciembre de 2026

- [x] Compilación 2.0.0 (3) subida y elegida; capturas de iPhone y de iPad; enviada a revisión.
- [x] **Rechazada el 5 de diciembre** por dos cosas de la ficha (2.3.3 capturas de 6.5" de la v1;
      1.5 URL de soporte). Arreglo en `docs/etapa-5/decisiones.md`: capturas C en 6.5" y 6.9",
      y la página nueva `jaffett23.com/ayuda`.
- [x] Braulio subió las capturas de 6.5" y 6.9", cambió la URL de soporte a `/ayuda` y reenvió
      la misma compilación 2.0.0 (3). Aprobada el mismo día; Braulio la publicó a mano.
- [x] Aviso de Último en pie en la cola (`novedad-2.0.0-uep`, 27 cuentas) y correo del
      lanzamiento listo para 16 (`marca/correos/`); el correo lo manda Braulio. Ver `40-…`.
- [ ] Después de publicar: cambiar la contraseña de la cuenta de revisión (se
      vio en una captura) y ponerla en App Store Connect; quitar de Supabase Auth la
      redirección de `vercel.app`; borrar `v1_conexion` del Vault.

Lo que se listó antes de enviar. **Sin verificar uno por uno**: se envió a revisión, así que
Braulio los dio por buenos.

- [ ] Pegar la descripción, las novedades y las palabras clave nuevas (las que hay son de la v1).
- [ ] Anotar qué variante de imagen se subió (A, B o C) en `docs/etapa-5/decisiones.md`.
- [ ] Contestar «No» a las dos preguntas nuevas de edad (compartir ubicación y citas).
- [ ] Reescribir las notas para App Review: dónde están reportar y bloquear, la cuenta de
      revisión, por qué «Gambling: Sí», que las Chispas no se compran, y actualizar la
      declaración de la v1 («solo rankings, sin premios») ahora que hay moneda virtual.
- [ ] Subir las capturas de la v2: **variante C**, `marca/tienda-apple/capturas/*-c.png` (elegida el 4 de diciembre de 2026). Cotejarlas antes con la app nativa.
- [x] ~~Clip de App en la 2.0.0~~ → **aplazado a la 2.1** (decidido el 4 de diciembre de 2026): objetivo nativo experimental (`@bacons/apple-targets`), sin OTA, y pone en riesgo la compilación del lanzamiento. Las imágenes de la tarjeta ya existen en `marca/tienda-apple/clip/`. Cuando toque: diseño de la pantalla del clip (tres variantes), `apple-app-site-association` en jaffett23.com y credenciales del objetivo nuevo.
- [x] ~~No pulsar «Añadir a revisión» hasta tener la compilación final y la fecha del relevo~~:
      las dos llegaron el 4 de diciembre.

**Android.** La prueba cerrada corre la 2.0.0 (versionCode 20) y, desde el 5 de diciembre de
2026, la OTA `5fc911d5` del canal `production` (commit `95ee36a`, **solo Android**): Inicio por
cierre, las fases con el torneo delante y todo lo de la app web. Paquete comprobado con el
`grep` (base y llave publicable). Es la primera OTA de Android con `baseUrl: "/app"`; se
revisó que en el teléfono no estorba (abajo, en «Pendiente de probar»). Falta decidir si se
compila la 21 solo por el icono sin marco: recomendación, esperar a otra razón nativa.

## Falta, en el orden acordado

1. ~~**Que un push a `main` publique en producción**~~: Braulio cambió la rama de producción
   a `main` el 5 de diciembre (Settings › Environments › Production › Branch Tracking); antes
   era `claude/install-project-skills-gy91qz`.
2. **Cerrar lo abierto en tiendas y panel**
   - Braulio prueba «Corregir la hora» en el panel (pide su segundo factor).
   - Confirmar que las noticias de la Serie A aparecen en la app (la fuente entró en la 042).
   - **Pedir producción en Google Play, ahora la primera de la lista.** Con la v2 en la App
     Store, quien usa Android se queda en la 1.0.2 (una TWA de `jaffett23.com`), y `/app` en
     un Android mandaba a Play: un círculo. **Desde el 7 de diciembre de 2026 (decidido por
     Braulio), `/app` en un Android abre la app web** (`ANDROID_A_PLAY = false` en
     `apps/sitio/lib/app-destino.ts`); se vuelve a encender el día que Play publique la 2.0.0.
     Ver la sección 5 de `docs/etapa-5/40-lanzamiento-ios-2.0.0.md`.
   - El cuestionario de edad y de contenido de Google Play para la v2.
   - Google Play: seguridad de los datos y la cuenta de demostración.
   - Probar «Entrar con Google» en la compilación de Play (huella SHA-1 de la llave de firma).
3. ~~**La lista del día del cambio de dominio**~~ y ~~**el relevo**~~: hechos el 4 de
   diciembre de 2026 (`docs/etapa-5/39-relevo-4-dic-2026.md`). Quedan los archivos de
   asociación si algún día se usan enlaces universales.
4. **Medir el costo de Pronos** con la llave del modelo de lenguaje: cuánto cuesta una
   jornada de razones y resúmenes.
5. **Unos días con la v1 congelada** antes de soltarla: `deshacer()` y la vuelta del dominio
   siguen disponibles mientras la 2.0.0 no se publique.
6. ~~**Las 4 vulnerabilidades de `npm audit`**~~: revisadas el 5 de diciembre de 2026. Son dos
   paquetes, y **ninguno llega a producción** (ni al paquete de la app, ni al sitio, ni a la
   ingesta): solo corren en la computadora o en EAS al compilar y publicar.
   - `cross-spawn` 7.0.6 (la «crítica»), por `expo-updates` › `@expo/spawn-async` y por las
     herramientas de depuración de React Native. Según `npm audit`: inyección de órdenes **en
     Windows** si un argumento lo controla un tercero. Aquí los argumentos son fijos. El
     arreglo (7.1.2) cabe en el rango que piden (`^7.0.6`), pero `npm update cross-spawn`
     también reescribe en el lockfile 45 binarios opcionales de otros sistemas: se hace junto
     con la siguiente actualización de dependencias, no suelto.
   - `minimatch` 10.2.6, por `@expo/fingerprint` (y de ahí los avisos de `expo` y
     `@expo/fingerprint`): denegación de servicio con patrones armados a propósito; los
     patrones son nuestros. El «arreglo» que propone npm es bajar a Expo 52: **no se hace**.
     Se va cuando Expo actualice su dependencia.

## Pendiente de probar

- **Que la OTA `5fc911d5` cargue en un Android de la prueba cerrada** (Yo › Ajustes › versión).
  Lleva `baseUrl: "/app"` dentro del paquete nativo, igual que la 2.0.0 (3) de iOS. Revisado
  en el código el 5 de diciembre, sin aparato: los recursos se resuelven por hash con
  `expo-updates`, `usePathname` no lleva la base, la vuelta de Google y Apple es
  `jaffett23://` y ninguna ruta empieza por `/app`.
- La app web en un escritorio con sesión real: Google y Apple, y todas las secciones.
- La entrada de verdad al panel se probó por Braulio; las pantallas se construyeron con el
  atajo de desarrollo.
- Una jornada real cerrada vista en Pronos; En vivo con un partido en juego de verdad.
- El pozo en teléfonos reales, de punta a punta: al lanzamiento.
- Una foto aprobada y una rechazada de verdad por el filtro.
- El borrado definitivo de una cuenta a los 14 días, con una cuenta real.
- El rendimiento de una lista de 100 Blobatar en un teléfono.
- Que el relevo del arranque no salte de tamaño en Android 12 o superior.

## Sin verificar al escribir esto

- `npm run tipos` falla en la app por `src/ui/BarraLateral.tsx:52` (el estilo de `Pressable` con
  `hovered`, del commit `0ae5702`). El sitio y los paquetes pasan. No rompe el paquete (Metro no
  revisa tipos), pero hay que arreglarlo antes del siguiente cambio de la app.

- Si `ANTHROPIC_API_KEY` está en Vercel; sin ella, Pronos escribe con plantilla.
  `RESEND_API_KEY` y `CORREO_REMITENTE` sí se pusieron el 4 de diciembre.
- El valor exacto de `SITIO_URL` (Vercel lo oculta): debe ser `https://jaffett23.com`, sin
  barra final.
- Por qué la pasada de `vivo` solo toca la liga 3.
- Por qué falló cuatro veces EAS Submit el 4 de diciembre (se sospecha la caída de Expo).
- La marca «Jaffett23» y el nombre «Pronos» ante el IMPI y en las tiendas.
- Los cupos de los demás planes de API-Sports.

## Decisiones abiertas

- ~~El enlace de invitación~~: hecho el 18 de diciembre de 2026 (`jaffett23.com/g/<código>`, `docs/etapa-6/decisiones.md` §15). La huella de Play quedó en `apps/sitio/lib/asociacion.ts` el 18 dic; los App Links entran con la próxima compilación.
- La revisión del nombre de un grupo público antes de salir en el catálogo: hoy sale directo
  y se revisa si alguien lo reporta.
- El reinicio de equipos en un Último en pie de grupo que dure más jornadas que equipos hay.
- El saldo de bienvenida para quienes vienen de la v1: hoy no se migra ninguna moneda.
- Las imágenes de grupo de la v1: hoy entran con la portada por defecto.
- Códigos de recuperación del segundo factor del panel: hoy se quita el factor desde Supabase.

## Para la siguiente compilación (no se compila solo por esto)

- **El icono sin marco rosa, en las dos tiendas** (ya está en `main`): Android desde el 4 de
  diciembre (`icono-android.png`), iOS desde el 7 (`icono.png`). Las compilaciones que hay (la
  20 de Android y la 2.0.0 de iOS) son de antes y por eso siguen con marco. El icono de 512 de
  la ficha de Play se sube a mano en la consola: `icono-sin-marco/play-icono-512.png`.
- ~~La imagen de arranque del sistema en blanco liso~~: ya va en la 20 de Android y en la
  2.0.0 (3) de iOS (comprobado con `git diff a09e78e fcfe455`: solo cambió el icono).
- `ascAppId: "6808300755"` en `eas.json`, para que `eas submit` corra sin preguntar.
- Cualquier librería nativa nueva que se decida de aquí a entonces.

## Después del lanzamiento (etapa 6)

Nada de esto entra en la 2.0.0. Cada tema dice qué existe ya, qué falta y qué hay que decidir
antes de empezar. Como toda pantalla nueva, cada uno arranca con su artefacto de tres variantes,
y cada paso espera la validación de Braulio antes del siguiente.

**El orden de trabajo, decidido por Braulio el 7 de diciembre de 2026.** Los números de abajo son
los de las secciones de este documento, que no siguen ese orden:

| Turno | Tema | Sección |
|---|---|---|
| 1 | Las bajas de la NFL · **cerrado el 7 dic 2026** | 5 |
| 2 | Los retos de Último en pie | 6 |
| 3 | Coin, los corazones extra y los ítems del avatar | 2 |
| 4 | Widgets y Live Activities | 1 |
| 5 | La probabilidad en vivo y la de la NFL | 4 |
| 6 | Fantasy | 3 |
| 7 | Minijuegos, en el lugar de Pronos | 8 |
| 8 | El jersey con tus colores, tres idiomas más y ligas nuevas | 7 |

Coin (3) y los widgets (4) piden compilación nativa: se juntan para una sola.

### 1. Widgets y Live Activities

**Qué es.** El partido en curso fuera de la app: en la pantalla de bloqueo, en la Isla
Dinámica del iPhone y, con la tarjeta chica, en el Apple Watch y en CarPlay; y un widget de
inicio en iOS y en Android con lo que cierra pronto y tus puntos.

**Qué existe hoy.** En la v2, nada: ni librería, ni tablas, ni funciones. Los tokens de Live
Activities de la v1 no se migran. Lo que sí hay es **el concepto y el contrato de la v1**,
con sus errores ya pagados, y la etapa 2 decidió rehacer la implementación «con el soporte de
widgets de Expo» (SDK 56 en adelante). **Sin verificar: qué paquete exacto y qué cubre hoy en
el SDK 58**; es lo primero que se comprueba.

**Lo que la v1 enseñó y se respeta:**
- Un partido en curso con predicción, **uno a la vez por aparato**; los demás se turnan.
- Cuál se elige: fuera lo de una liga que no juegas; primero el de uno de tus equipos, luego
  el que más puntos tenga en juego, luego el que empezó primero. Se decide al arrancar.
- La arranca, la actualiza y la termina **el servidor**, y solo cuando cambia el estado:
  Apple limita las actualizaciones por hora.
- Un iPhone tiene varios tokens a lo largo del tiempo y el de la actividad también cambia: el
  servidor se queda con el último. Una actividad «viva» caduca a las doce horas.
- Cuatro presentaciones: pantalla de bloqueo, Isla desplegada, Isla cerrada y tarjeta chica.
- **Prendas con los colores del equipo, nunca escudos.**

**Qué falta construir.**
- Base: tablas para los tokens de arranque y de actividad por aparato, la huella del último
  estado enviado y los olvidos; funciones para registrar, elegir partido y dar de baja.
- Ingesta: un paso nuevo tras `calificar()` que mande a APNs (Live Activities van directo a
  Apple, no por el servicio de push de Expo: **sin verificar si Expo ya lo ofrece**). La
  llave de APNs es la misma de la v1.
- App: la extensión de widget (SwiftUI en iOS; en Android el widget es otra pieza), el alta
  de tokens y un interruptor en Yo › Ajustes.
- Regla pura con pruebas en `packages/reglas` (qué partido, qué se enseña, cuándo se manda).
- Aviso de privacidad: sin encargado nuevo si va directo a Apple.

**Compilación:** sí, y es la más cara del proyecto en nativo. Sin Mac no hay simulador: se
prueba en el iPhone.

**Por decidir:** si Android lleva algo equivalente (notificación persistente) o solo widget;
qué enseña el widget de inicio; si entra el reloj.

### 2. Coin, los corazones extra y los ítems del avatar

**Qué es.** La moneda de pago. **Chispas y Coin son dos monedas distintas** (precisado por
Braulio el 4 de diciembre de 2026):

| | Chispas | Coin |
|---|---|---|
| Cómo se obtiene | Jugando | Se compra |
| Valor | Ninguno | Lo que cuesta comprarla; no se canjea de vuelta |
| Para qué sirve | Jugar: accesorios, cuotas del pozo | **Hasta ahora, solo dos cosas:** dos corazones extra en Último en pie e ítems para tu avatar |
| Entra a un pozo | Sí, solo las ganadas | **Nunca** |

**Qué existe hoy.**
- `monedas_libro.origen` ya distingue `ganada` de `comprada`, y `monedas_saldo` lleva las
  ganadas aparte. El pozo solo mira las ganadas.
- `articulos` tiene la fila `vida_extra`: tipo vida, 300, **apagada**. El panel no deja
  encenderla mientras Coin no se venda.
- `uep_estado` ya cuenta vidas compradas (008) y la app ya las pinta: corazones azules,
  después de los rojos; la primera que se pierde es la última comprada.
- Los 42 accesorios de hoy se compran con Chispas o se ganan. Ninguno pide Coin.

**Decidido por Braulio el 4 de diciembre de 2026:**
- **Dos corazones extra por temporada, y se compran de uno en uno.** Sustituye a lo que dejó
  la etapa 4 («una vida extra por edición, 300»). Ojo al construirlo: en LaLiga, la Premier y
  la Serie A hay dos ediciones por temporada, así que el tope se cuenta sobre la temporada
  entera y no sobre cada edición.
- **Los accesorios de hoy se quedan en Chispas.** Coin comprará **accesorios nuevos**, que se
  elegirán en su momento.

**Qué falta construir.**
- Compras dentro de la app en las dos tiendas: los productos, los precios por país, la
  validación del recibo **en el servidor** antes de asentar nada en el libro, reembolsos y
  restaurar compras. La librería está por elegir y es nativa.
- La función que compra **un** corazón con Coin, lo suma a la edición en curso y rechaza el
  tercero de la temporada. La fila `vida_extra` de hoy (300, apagada) se ajusta a esto.
- Los accesorios nuevos de Coin: una columna de moneda en `articulos` (hoy el precio es
  siempre en Chispas), su dibujo en `accesorios.ts` y su lugar en la tienda. Las 42 piezas de
  hoy no cambian de moneda.
- La pantalla: dónde se ve el saldo de Coin, la tienda de Coin y el botón dentro de Último en pie.
- Panel: el libro de Coin, reembolsos y la señal de abuso.
- Legal: términos y reglas (hoy dicen que nada se compra), aviso de privacidad, y es
  **cambio material**: obliga a reaceptar.
- Tiendas: declarar compras dentro de la app; revisar la clasificación de edad.

**Lo que no se negocia:** Coin nunca entra a un pozo ni a una cuota de grupo, no se canjea
por nada con valor y no compra ventaja en la quiniela. Los corazones son de Último en pie y
de nada más.

**Depende de:** que Último en pie esté abierto. Y de lo fiscal: la etapa 1 dejó dicho que
con el primer ingreso hay que dar de alta una actividad adicional ante el SAT, y que el plan
de API-Sports debe ser comercial.

**Compilación:** sí. **Por decidir:** precios y paquetes de Coin, el precio de cada corazón,
cuáles son los accesorios nuevos y si llega antes o después de los anuncios.

### 3. Fantasy

**Qué es.** El tercer juego del selector de Inicio: armar una plantilla de jugadores reales y
sumar por lo que hagan en la cancha.

**Qué existe hoy.** La tarjeta «Pronto» en Inicio (`home/SelectorJuego.tsx` ya tiene el tipo
`fantasy`), y `grupos.modalidad` ya admite `fantasy`. Los nombres `fantasy_plantillas` y
`estadisticas_jugador` están **reservados, sin crear**. No hay reglas escritas.

**Qué falta, y es casi todo.**
- **Las reglas**, que no existen: por liga o entre ligas, tamaño de la plantilla,
  presupuesto o elección libre, capitán, cambios, cuándo cierra, cómo puntúa cada posición
  en futbol y en NFL, desempates.
- Datos: estadísticas por jugador en cada partido. API-Sports las tiene en futbol (ya
  llegan las calificaciones para «los mejores del partido»); **en la NFL hay que medir qué
  trae y con qué retraso**. El costo en peticiones sube: hoy el detalle de un domingo de NFL
  ya ronda las 1,100.
- Base: plantillas, jugadores, precios, puntajes por jugador y por jornada, tablas.
- App: elegir plantilla, la jornada en vivo y las tablas. Es el juego con más pantallas.
- Grupos de Fantasy, retos y avisos propios.

**Riesgo legal.** Sin premios sigue siendo un juego de conocimiento. La etapa 1 anotó que el
piloto de fantasy diario con dinero de Google en México terminó en junio de 2026: Fantasy
aquí es **sin dinero** o no es.

**Compilación:** no hace falta por sí mismo. **Por decidir:** todo lo de reglas, y si
arranca con una sola liga.

### 4. La probabilidad en vivo y la de la NFL

**Qué es.** Hoy la barra de probabilidad es la predicción del proveedor **antes** del
partido y no se mueve; por eso va rotulada «antes del partido». La NFL no tiene esa
predicción en API-Sports y su partido no enseña barra. Falta: que la barra se mueva durante
el juego y que la NFL tenga una.

**Qué existe hoy.** `partido_detalle.prediccion` para el futbol; la regla del titular en
`packages/reglas/src/previa.ts`; ESPN ya se consulta, pero solo para cotejar horas.

**Qué falta.**
- Fuente: la etapa 4 la apuntó a ESPN («fase 2, con ESPN»). **Sin verificar qué publica hoy
  ESPN de probabilidad en vivo, para qué ligas, y bajo qué condiciones de uso**: ESPN no
  tiene contrato y la etapa 1 dijo que no sirve como base de una app con ingresos.
- Alternativa propia: calcularla con el modelo de Pronos más el marcador y el minuto. No
  depende de terceros y hay que validarla contra resultados reales.
- Guardarla por partido en cada pasada de 5 minutos y enseñarla en En vivo y en la ficha.
- Fase 2 de la etapa 1: la curva en el tiempo y el campo gráfico con jugada a jugada, que
  piden otro proveedor o plan.

**Regla que no cambia:** es probabilidad, nunca momio, nunca una casa.

**Compilación:** no. **Por decidir:** fuente ajena o cálculo propio; si la curva entra.

### 5. Las bajas de la NFL

**Cerrado el 7 de diciembre de 2026.** Construido (047 y 049, OTA `production` `d44b7998`) y
probado por Braulio en el teléfono. Lo que sigue en esta sección es el planteamiento original;
el detalle de lo hecho está en `docs/etapa-6/decisiones.md`.

**Qué es.** En el futbol la previa enseña lesionados y suspendidos (salvo en la Liga MX, que
el proveedor no cubre). En la NFL, no.

**Qué existe hoy.** `partido_detalle.bajas` y `traducirMotivoBaja` para el futbol. De la NFL
se sabe que el proveedor las manda **en inglés y por equipo**, no por partido.

**Qué falta.**
- Ingesta: pedirlas por equipo a menos de 24 horas del partido y otra vez cerca del inicio,
  y colgarlas del partido. Cuesta peticiones del cupo de la NFL.
- Traducción por partes, como las anotaciones (`nfl-texto.ts`): el estatus (fuera, dudoso,
  cuestionable, reserva de lesionados) y la zona del cuerpo; lo que no se reconozca se deja
  como llegó. Con pruebas sobre datos reales.
- La previa de la NFL con su bloque de bajas, y Pronos puede usarlas como contexto.

**Compilación:** no. Es el más chico de los ocho.

### 6. Los retos de Último en pie

**Qué es.** Hoy los cuatro retos son de quiniela (gánale a Pronos 40, el que él falló 60,
cinco resultados 25, todo a tiempo 10). Último en pie no paga Chispas por nada.

**Qué existe hoy.** `retos_tipos` (los retos son filas, con su ámbito y su monto),
`resolver_retos`, el panel de Retos y la familia de avisos. Quedaron fuera dos candidatos de
quiniela: racha de tres y contra la corriente.

**Qué falta.**
- Decidir cuáles. Ideas a poner en el artefacto: sobrevivir N jornadas seguidas, elegir a un
  visitante y acertar, terminar la edición con todas las vidas, ganar con el equipo que
  menos gente eligió.
- `resolver_retos` aprende a leer `uep_elecciones` y `uep_estado`.
- La pestaña de Pronos o la de Último en pie enseña esos retos.
- Los espectadores: si cobran o no.

**Depende de:** abrir Último en pie para todos. **Compilación:** no.

### 7. El jersey con tus colores, tres idiomas más y ligas nuevas

**El jersey con tus colores.** Un accesorio que viste al Blobatar con la prenda de tu equipo.
Se dejó fuera de los 42 porque «espera a que existan los equipos favoritos».
- Existe: la tabla `equipos_favoritos`, `config.favoritos_por_liga` (3) y el dibujo de la
  prenda (`ui/Prenda.tsx`, dos colores y un patrón).
- Falta: **la pantalla para elegir favoritos** (no hay ninguna en la v2), la pieza en
  `accesorios.ts` que reciba colores y patrón en vez de ser fija, y decidir en qué ranura va,
  cómo se obtiene y qué pasa con varios favoritos.
- Los favoritos sirven además para lo del punto 1 (qué partido va a la pantalla de bloqueo).
- Sin escudo: es la prenda con colores, igual que en toda la app.

**Portugués, italiano y francés.** La etapa 1 pidió la arquitectura lista.
- Existe: `textos/es.ts` y `en.ts`, que la app elige por el idioma del teléfono;
  `packages/legal` en dos lenguas con una prueba que las compara; el ajuste de idioma de los
  avisos.
- Falta por idioma: el archivo de textos de la app, los del sitio y las páginas por liga,
  los tres textos legales (manda el español), los avisos, la traducción de la NFL y de las
  bajas, las fichas de las dos tiendas y **la voz de Pronos, que hoy solo escribe en español**.
- Por decidir: quién revisa cada traducción, y si un idioma nuevo abre países nuevos (el
  lanzamiento es en América; la Unión Europea quedó para después por su regulación).

**La Ligue 1 y cinco ligas de América Latina.**
- Existe: activar una liga es dar de alta filas. **El precio de API-Sports no depende de las
  ligas, sino de los deportes** (confirmado por Braulio el 4 de diciembre de 2026): hoy se
  pagan dos, futbol y NFL, y todas las ligas de futbol van en la misma suscripción. Lo que
  sí se reparte entre más ligas es el cupo diario de 7,500 peticiones. De la v1 hay 151
  predicciones de Ligue 1 archivadas en `archivo_v1.predicciones_ligue1`, recuperables.
  `/quiniela-ligue-1` hoy redirige a la portada.
- Falta por liga: el alta en `ligas` y `packages/ingesta/src/ligas.ts`, los colores y el
  patrón de cada equipo, las ediciones de Último en pie, una fuente de noticias, su página
  pública y **medir qué cobertura real da el proveedor** (la Liga MX, por ejemplo, no trae
  bajas).
- **Por decidir: cuáles son las cinco.** No están nombradas en ningún documento.

**Compilación:** ninguna de las tres.

### 8. Minijuegos, en el lugar de Pronos

**Qué es.** Juegos cortos dentro de la app, en la pestaña que hoy ocupa Pronos.

**Decidido por Braulio el 4 de diciembre de 2026:**
- **Van después del lanzamiento.** La 2.0.0 sale con la pestaña de Pronos como está, así que
  la ficha de las tiendas que se prepara hoy no cambia.
- **Pronos sigue jugando, con toda su dinámica**: el duelo, la jornada partido a partido con
  su razón, los retos y su lugar en tablas, grupos y podios. **Solo cambia su ubicación**, y
  dónde queda se revisa cuando llegue el momento.

**Los juegos que puso Braulio como ejemplo:**

| Juego | Qué es | Lo que hay que resolver |
|---|---|---|
| **Perfect 11** | Armar tu once ideal. **Se puede guardar o no**: jugar por jugar, o dejarlo guardado | De qué liga o de todas, con qué formaciones, si el once guardado se enseña en tu ficha y si se compara con el de tus amigos. Pide el catálogo de jugadores por equipo, que hoy solo llega dentro de las alineaciones |
| **Penaltis** | Tirar o atajar penales con un gesto | Contra quién (Pronos de portero es lo natural), cuántos tiros, y la física del gesto |
| **Canastas** | Encestar deslizando el dedo | Es basquetbol, un deporte que la app no tiene: va como juego suelto, sin liga detrás |
| **Jugadas de tocho** | Elegir o trazar la jugada de futbol bandera y ver si avanza | Si es de estrategia (elegir entre jugadas) o de trazo libre |
| **Flag** | Quitar la banderola o esquivar al defensor | Reflejos y tiempo de reacción |

**Cinco más, propuestas (ninguna decidida):**

| Juego | Qué es | Por qué encaja |
|---|---|---|
| **Mayor o menor** | Dos equipos o dos jugadores y un dato: ¿quién tiene más goles, más yardas, más puntos? Se sigue hasta fallar | Usa datos que ya llegan (posiciones, goleadores, líderes). Es el más barato de construir y el que más se repite |
| **Adivina la prenda** | Sale un jersey o un casco con sus dos colores y su patrón, sin nombre: ¿de quién es? | Solo existe aquí: es nuestro sistema de identidad convertido en juego, y enseña a leer la app. Sin un solo escudo |
| **Gol de campo** | Patear un gol de campo de la NFL deslizando el dedo, con distancia y viento que cambian | El gemelo de los penaltis para la NFL: las dos mitades de la app tienen su juego de puntería |
| **Atajadas** | Eres el portero: los tiros llegan cada vez más rápido y hay que ir al lado correcto | Reflejos puros, partidas de veinte segundos. Comparte la física con Penaltis |
| **Trivia relámpago contra Pronos** | Cinco preguntas de la jornada, diez segundos cada una; Pronos contesta las mismas | Le da a Pronos un lugar natural dentro de la pestaña nueva, y las preguntas salen de lo que ya está en la base |

**Lo que la mudanza mueve, para cuando toque:**
- **A dónde va Pronos.** Opciones para el artefacto: una sección dentro de la pestaña nueva;
  el duelo en Yo (ya hay un número ahí) y la jornada dentro de cada liga; o los retos se
  quedan donde están y Pronos entra como rival dentro de los minijuegos.
- **La barra.** Hoy: En vivo, Grupos, el 23, Pronos y Yo, con su icono y su texto
  (`nav.pronos`) y en el riel de escritorio. Cambian el nombre, el icono y la ruta.
- **Lo que apunta a Pronos:** el aviso que al tocarlo abre Pronos, los retos, la portada del
  sitio y los textos y capturas de las tiendas.

**Qué falta, además.**
- Si pagan Chispas, cuánto y con qué tope diario: una fuente nueva de Chispas mueve la
  economía de la tienda y del pozo, y la señal de abuso del panel. Coin no entra aquí.
- Base: el nombre `minijuegos_partidas` está reservado desde la etapa 2, sin crear. Hacen
  falta partidas, puntajes, mejores marcas y la llave que impide cobrar dos veces. **Lo que
  se cobra lo valida el servidor**, no el teléfono: un juego de puntería corre en el aparato
  y se puede falsear, así que el pago va con tope y no con el puntaje tal cual.
- Tablas por juego: país, amigos y grupos, como todo lo demás.
- Los juegos de gesto se construyen con Reanimated y Gesture Handler, a 60/120 fps y con
  hápticos; con «reducir movimiento» siguen siendo jugables.
- De dónde salen las preguntas de la trivia y quién las revisa.
- Legal: son juegos de habilidad que, como mucho, pagan Chispas sin valor. Nada con azar y
  premio. Los jugadores reales se nombran como dato, sin fotos; los equipos, con su prenda.

**Compilación:** con lo instalado hoy (Reanimated, gestos, SVG y hápticos), no. Si algún
juego pide un motor gráfico o sonido, sí.

## Decidido que no

- **Chat entre usuarios** (4 de diciembre de 2026).
- **Vender Chispas** (4 de diciembre de 2026). Coin es otra moneda, la que sí se compra.
- Ranking por estado.
- Escudos y logotipos, tampoco en En vivo.
- La línea del mercado a la vista.
- Cámara para la imagen de grupo.
- Tope de expulsiones por semana.
- Grupos automáticos por liga y país.
