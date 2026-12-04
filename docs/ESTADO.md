# Estado

Qué está hecho, qué falta y qué sigue abierto. **Foto del 4 de diciembre de 2026.** Este
documento envejece rápido: antes de fiarse de una línea, se mira el código o `git log`. El
detalle de cada pantalla, con lo que se probó, está en `docs/etapa-4/decisiones.md` y
`docs/etapa-5/decisiones.md`.

Meta: publicar la 2.0.0 en las dos tiendas y hacer el relevo de la v1 entre fines de febrero
y marzo de 2027.

## En una mirada

| Etapa | Qué es | Estado |
|---|---|---|
| 1 | Alcance, proveedores, viabilidad legal | Cerrada (28 de noviembre de 2026) |
| 2 | Stack, modelo de datos, esqueleto | Cerrada (28 de noviembre) |
| 3 | Sistema de diseño | Cerrada (28 de noviembre) |
| 4 | Las pantallas, el panel, los avisos | Cerrada (1 de diciembre) |
| 5 | Imagen de grupo, arranque, legales, migración, pozo, sitio, app web, tiendas | **En curso** |

Pruebas en verde: reglas 122, ingesta 54, legal 4 y sitio 14.

## Hecho

**La app** (iOS, Android y web)

- Acceso: registro en cuatro pasos con código, Google, Apple y recuperar contraseña por código.
- Inicio: lo urgente primero, ligas ordenadas por cierre, adelantados y aplazados aparte.
- Dentro de una liga: Partidos · Tabla · Liga, la ficha del partido con sus pestañas, la previa.
- Último en pie por dentro, con ediciones y espectadores. **Cerrado para todos por interruptor.**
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
- 42 migraciones aplicadas.

**La migración**

- Ensayada el 2 de diciembre: 24 cuentas nuevas y 2 fusiones, 2,757 predicciones y 2,578
  puntos iguales a la v1 partido por partido; `deshacer()` probado.
- Decidido: todos arrancan sin Chispas el día del lanzamiento.

**Las tiendas**

- Android: llave de subida de la v1 en Expo; compilación con `versionCode` 20 en la prueba
  cerrada (canal `production`). Más de 12 probadores desde el 26 de noviembre.
- iPhone: compilación `preview` instalada; la versión 2.0.0 creada en App Store Connect.
- Ficha de Apple: imágenes de encabezado y de búsqueda subidas, texto promocional puesto,
  China continental quitada de la disponibilidad. Los textos de la ficha, en
  `marca/tienda-apple/ficha-2.0.0.txt`.
- La cuenta de revisión para Apple y Google (037).
- Supabase Auth: las dos direcciones `/app/` en la lista de redirecciones y la plantilla
  «Magic Link» con el código.

## En curso

**La ficha de la App Store para la 2.0.0**

- [ ] Pegar la descripción, las novedades y las palabras clave nuevas (las que hay son de la v1).
- [ ] Anotar qué variante de imagen se subió (A, B o C) en `docs/etapa-5/decisiones.md`.
- [ ] Contestar «No» a las dos preguntas nuevas de edad (compartir ubicación y citas).
- [ ] Reescribir las notas para App Review: dónde están reportar y bloquear, la cuenta de
      revisión, por qué «Gambling: Sí», que las Chispas no se compran, y actualizar la
      declaración de la v1 («solo rankings, sin premios») ahora que hay moneda virtual.
- [ ] Capturas de pantalla de la v2.
- [ ] No pulsar «Añadir a revisión» hasta tener la compilación final y la fecha del relevo.

**Una actualización retenida.** El riel de escritorio y lo que salga de las pruebas en la web
se publican juntos, por decisión de Braulio. Es la primera después de `baseUrl: "/app"`: se
revisa con cuidado contra los dos paquetes.

## Falta, en el orden acordado

1. **Cerrar lo abierto en tiendas y panel**
   - Braulio prueba «Corregir la hora» en el panel (pide su segundo factor).
   - Confirmar que las noticias de la Serie A aparecen en la app (la fuente entró en la 042).
   - El cuestionario de edad y de contenido de Google Play para la v2.
   - Pedir producción en Google Play: Braulio decidió esperar más días.
2. **La lista del día del cambio de dominio**: apuntar `jaffett23.com` a la v2, quitar
   `noindex`, las redirecciones de Supabase para el dominio final, quitar `exp://**` y las
   direcciones de Expo Go, los archivos de asociación de las apps si se usan enlaces
   universales, y el orden exacto con la migración.
3. **Medir el costo de Pronos** con la llave del modelo de lenguaje: cuánto cuesta una
   jornada de razones y resúmenes.
4. **El relevo**: `supabase/migracion-v1/LEEME.md`, paso por paso.

## Pendiente de probar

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

- Si `ANTHROPIC_API_KEY`, `RESEND_API_KEY` y `CORREO_REMITENTE` ya están en Vercel. Sin la
  primera, Pronos escribe con plantilla; sin las otras dos, no sale el correo de incidencias.
- El estado del último despliegue de Vercel: el último que se comprobó en verde fue el del
  riel de escritorio.
- La marca «Jaffett23» y el nombre «Pronos» ante el IMPI y en las tiendas.
- Los cupos de los demás planes de API-Sports.

## Decisiones abiertas

- El enlace de invitación (hoy se comparte el usuario).
- La revisión del nombre de un grupo público antes de salir en el catálogo: hoy sale directo
  y se revisa si alguien lo reporta.
- El reinicio de equipos en un Último en pie de grupo que dure más jornadas que equipos hay.
- Cuándo se abre Último en pie para todos.
- El saldo de bienvenida para quienes vienen de la v1: hoy no se migra ninguna moneda.
- Las imágenes de grupo de la v1: hoy entran con la portada por defecto.
- Códigos de recuperación del segundo factor del panel: hoy se quita el factor desde Supabase.

## Para la siguiente compilación (no se compila solo por esto)

- El icono adaptable de Android sin marco.
- La imagen de arranque del sistema en blanco liso.
- Cualquier librería nativa nueva que se decida de aquí a entonces.

## Después del lanzamiento

Coin y la vida extra, Fantasy (hoy una tarjeta con «Pronto»), widgets y Live Activities,
la probabilidad en vivo y la de la NFL, las bajas de la NFL, los retos de Último en pie,
el jersey con tus colores, portugués, italiano y francés, y la Ligue 1 con las ligas de
América Latina.

## Decidido que no

- **Chat entre usuarios** (4 de diciembre de 2026).
- **Vender Chispas** (4 de diciembre de 2026).
- Ranking por estado.
- Escudos y logotipos, tampoco en En vivo.
- La línea del mercado a la vista.
- Cámara para la imagen de grupo.
- Tope de expulsiones por semana.
- Grupos automáticos por liga y país.
