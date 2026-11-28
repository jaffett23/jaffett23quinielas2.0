# Etapa 4 · Pantallas

Se actualiza conforme se valida cada pantalla.

## Pantalla 1 · Acceso (validada el 28 de noviembre de 2026)

Artefacto: `01-acceso.html`. Variante elegida: **B, Pasos**.

| Tema | Decisión |
|---|---|
| Estructura | El 23 en el tercio superior; una hoja de vidrio en los dos tercios de abajo |
| Entrar | Correo, contraseña con ojo, «Recuperar contraseña», botón y Google / Apple |
| Sesión | Siempre se guarda en el aparato. No hay interruptor de «mantener sesión» |
| Registro | Cuatro pasos: cuenta (correo y contraseña), código del correo, datos (usuario, fecha, país, términos) y avisos. El correo se confirma antes de pedir lo demás (cambio pedido por Braulio el 28 de noviembre) |
| Mayoría de edad | Se calcula con la fecha de nacimiento. No hay casilla |
| Tras Google o Apple | Paso obligatorio con usuario, fecha de nacimiento, país y términos |

Implementado en `apps/movil/src/app/acceso.tsx` y `completar.tsx`, con la conexión real
a Supabase. Las validaciones viven en `packages/reglas/src/registro.ts`, con pruebas.

### Código del correo

Se aceptan códigos de 6 a 8 dígitos, porque el largo lo decide la configuración de
Supabase. Hay botón para reenviarlo. Desde el código se puede volver a corregir el correo;
desde los datos ya no, porque la cuenta existe.

### Recuperar contraseña

Por código, sin enlaces: «Recuperar contraseña» envía un código de 6 dígitos; en la misma
hoja se escribe el código y la contraseña nueva, y la sesión queda abierta.

### Probado de punta a punta (28 de noviembre de 2026)

| Camino | Resultado |
|---|---|
| Registro por correo con código | Funciona (cuenta real de Braulio) |
| Google y Apple en el navegador | Funciona; la primera vez pide «Un dato más» |
| Google y Apple en el iPhone con Expo Go | Vuelve a la app |
| Recuperar contraseña | Probado con un código falso; falta con un correo real |

Configuración en `02-configurar-acceso.md`. Antes del lanzamiento: quitar `exp://**` y
las direcciones de Expo Go de la lista de Supabase, y renovar la clave de Apple cada 6
meses. Los enlaces de términos y aviso de privacidad aún no abren nada; los textos se
redactan en la Etapa 5.

## Pantalla 2 · Home (validada el 28 de noviembre de 2026)

Artefacto: `02-home.html`. Variante elegida: **B, Lo urgente primero**, con los
corazones de Último en pie en rojo (`#E5484D`).

| Tema | Decisión |
|---|---|
| Selector | Quinielas · Último en pie · Fantasy, con el número de lo que cierra en menos de 30 minutos |
| Tira de urgentes | Partidos que cierran en menos de 30 minutos sin marcador; si no hay, no aparece |
| Ligas | Filas compactas: anillo de avance, jornada y cuenta atrás, puntos y puesto en tu país |
| Último en pie | Vidas en corazones: las 5 de la temporada en rojo y las compradas en azul, después de ellas (la primera que se pierde es la última comprada), cuántos siguen en pie en tu país, equipo elegido o cuenta atrás; fuera, atenuada con tu puesto |
| Fantasy | Una tarjeta con «Pronto» |
| Agregar liga | Tarjeta punteada que abre la lista de ligas que aún no juegas |
| Barra inferior | En vivo, Grupos, el 23, Pronos y Yo; las otras cuatro pestañas aún son de relleno |

Implementado en `apps/movil/src/app/(app)/index.tsx` y `src/home/`, con los datos de
`resumen_home()` y `cierran_pronto()` (migración 007).

Pendiente: el conteo de «en pie» es por país; el brief lo pide por grupo favorito, y se
cambia cuando existan los grupos. Tocar una liga aún no abre nada: es la siguiente pantalla.

## Pantalla 3 · Dentro de una liga (validada el 28 de noviembre de 2026)

Artefacto: `04-liga.html`. Variantes elegidas: **jornada A (Rejilla)**, **ficha A (Hoja
flotante)** y **tabla A (Podio)**.

| Pantalla | Decisión |
|---|---|
| Jornada | Recuadro de la liga con anillo, barra de jornadas, pestañas Partidos · Tabla y los partidos de dos en dos por día. Terminado: marcador real, «Tú x–y» y puntos. En juego: marcador en magenta y minuto |
| Ficha | Hoja flotante sobre la jornada: tu marcador, desglose de puntos, últimos cinco, y los pronósticos de Pronos y amigos desde el cierre |
| Tabla | Podio de tres con Blobatar, lista densa debajo y tu fila fija al pie; ámbitos México · Amigos · Grupos |

### Pendiente de decidir: el detalle del partido en la ficha

Comprobado contra API-Sports el 28 de noviembre de 2026 (plan Pro):

- Futbol, las cinco ligas: eventos (goles, tarjetas, cambios, VAR), alineaciones con
  formación y técnico, estadísticas del partido (posesión, tiros, xG, pases) y por jugador.
  Todo llega en UNA petición (`/fixtures?id=`). En la previa viene vacío: las alineaciones
  aparecen poco antes del inicio. Lesionados: en las cuatro europeas, no en la Liga MX.
- NFL: anotaciones con cuarto, reloj y descripción, estadísticas por equipo y por jugador.
  No hay alineaciones.
- No hay narración minuto a minuto en texto: lo que existe es la lista de eventos.
