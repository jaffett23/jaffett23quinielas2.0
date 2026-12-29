# Diseño

Los valores y las reglas visuales ya decididas. Lo que está aquí no se vuelve a discutir en
cada pantalla: se aplica. Lo que cambie, se cambia aquí con su razón y su fecha.

Las decisiones originales, con sus artefactos, están en `docs/etapa-3/decisiones.md` (el
sistema) y en `docs/etapa-4` y `etapa-5` (cada pantalla). Escrito el 4 de diciembre de 2026.

## 1. La dirección

**Cristal.** Superficies de vidrio translúcido con borde de luz, sobre **blanco puro** con
luz magenta y azul hielo. Solo hay tema claro: no existe modo oscuro y no se diseña uno sin
decidirlo antes.

El objetivo de la v2 es que se sienta nativa: física real, 60/120 fps, estándar de Apple.
Por eso dejó de ser una web envuelta.

## 2. Los valores

Viven en `apps/movil/src/tema.ts` para la app y en las variables de `apps/sitio/app/portada.css`
para el sitio. **Son los mismos: si cambia uno, cambia el otro.** Ningún color ni radio se
escribe suelto en un componente.

### Color

| Nombre | Valor | Para qué |
|---|---|---|
| `magenta` | `#EF3093` | La marca. El 23, la acción principal, el marcador en juego, la lámpara de la barra |
| `magentaTinta` | `#C81F78` | Magenta sobre blanco cuando es texto |
| `tinta` | `#0C0B12` | Texto y contornos |
| `tinta2` · `tinta3` | `#5F5C6B` · `#8E8B99` | Texto secundario y terciario |
| `fondo` | `#FFFFFF` | El fondo, siempre blanco |
| `azul` | `#1F86EA` | La pestaña seleccionada. Las vidas compradas |
| `hielo` | `#5CB0FF` | El inicio del aro de avance; la luz del fondo |
| `lima` | `#D8FF5E` | Lo tuyo y lo que corre: «Tú» en vivo, la cuenta atrás, «Cierra en», la jornada elegida, la barra de Pronos. `limaVelo` (al 32 %): el tinte de los visitantes que pagan «De visita» en Último en pie (7 dic 2026) |
| `limaTinta` | `#24330A` | Texto sobre lima |
| `rojo` · `rojoTinta` | `#E5484D` · `#B42318` | Las vidas de Último en pie, lo perdido, lo destructivo |
| `verde` | `#18A058` | Lo logrado, «va ganando» |
| `ambar` · `ambarTinta` | `#F5A524` · `#B87400` | Lo dudoso: «en duda» en las bajas, «va empatando». Con `rojoVelo` y `ambarVelo` (al 10 y 16 %) de fondo en las píldoras de bajas de la NFL (7 dic 2026) |
| `campeon` · `campeonTinta` · `campeonVelo` | `#E2B33C` · `#5A4200` · `#FBF1D6` | **Solo para campeones de temporada** (D7, 14 dic 2026): el sello «Campeón» en las tablas, el Telón, el salón de la fama y la vitrina. No se usa para nada más, para que no se gaste. El oro de Coin (`oro`) es otro |
| `linea` · `velo` | tinta al 10 % · al 7 % | Separadores y fondos apenas marcados |

Los estados de En vivo en Último en pie son tres y solo tres: verde (va ganando), ámbar (va
empatando) y rojo (va perdiendo). El medidor del panel: azul por debajo del 60 %, ámbar
desde el 60 % y rojo desde el 85 %.

### Tipografía

| | Fuente | Uso |
|---|---|---|
| Títulos y cifras | **Bricolage Grotesque 800** | Titulares, marcadores, puntos, el 23 |
| Texto | **DM Sans** 400, 500, 600 y 700 | Todo lo demás |

En el sitio, los títulos van con interletra de −0.03 em e interlínea de 1.04.

### Radios

| | |
|---|---|
| Casilla de marcador | 10 |
| Botón y campo | 14 |
| Tarjeta | 24 |
| Hoja y barra inferior | 30 |
| Píldora | 999 |

### Medidas

- **Columna de contenido: 520 de ancho como máximo**, centrada. En pantalla grande las
  pantallas no se ensanchan.
- **Se diseña y se prueba a 390 px**, sin desborde horizontal.
- Botón: 48 de alto. Riel de escritorio: 248 de ancho, desde 900 px y solo en la web.
- Barra inferior: de vidrio, con el sello del 23 al centro: un círculo de 56 con el 23
  **dibujado** (el trazo del logo, no texto) a 40 de ancho, que sobresale 16 del vidrio.

## 3. El vidrio

`ui/Vidrio.tsx`: un desenfoque real debajo (`expo-blur`, intensidad 40, tinte claro), un velo
blanco al 62 % encima y un borde blanco casi opaco de 1. En el sitio, un degradado blanco del
86 al 56 % con desenfoque de 14 px y una sombra larga y suave.

**La barra de abajo lleva `VidrioEsmerilado`** (artefacto 98 · C, 29 dic 2026): intensidad 90, blanco al 75 % en total y
sombra. Es la única pieza con contenido que le pasa por detrás. En Android desenfoca desde la versión 12, con las
pantallas dentro de un `BlurTargetView` (`ui/ConBarra.tsx`); antes de la 12 va en blanco sólido. En la web, 87 % de blanco.

El efecto Liquid Glass nativo de iOS (`expo-glass-effect`) solo donde exista; el material
propio es el que se ve igual en Android y en la web.

## 4. Las piezas ya decididas

| Familia | Variante |
|---|---|
| Botones | Redondeado, radio de 14 |
| Estados | Tinte |
| Formularios | Vidrio |
| Tablas | Densa |
| Pestañas | Píldora (`ui/Segmento.tsx`) |
| Modales | Hoja flotante |
| Animaciones | Gelatina |

- **Recuadro de liga:** un anillo con el aro de avance, de hielo a magenta (`ui/Aro.tsx`).
  Dentro de una liga, una X pequeña arriba a la derecha regresa a Inicio.
- **Partidos:** de dos en dos; un equipo por renglón con su casilla a la derecha. La casilla
  sin marcador lleva borde punteado neutro.
- **Marcadores:** las casillas abiertas son campos numéricos. Se guarda solo cuando los dos
  lados tienen número; tras el primer dígito el foco pasa al visitante (dos dígitos en la NFL).
  En la NFL no hay teclas de más y menos: se escribe.
- **La ficha del partido** se abre tocando el nombre de un equipo o el pie de la celda,
  nunca la casilla. No cambia de alto al cambiar de pestaña.
- **Tablas de jugadores:** podio de tres con Blobatar, lista densa debajo y tu fila fija al
  pie cuando la tabla es larga y no estás en el podio.
- **«Tabla» es de jugadores; «Liga» es de equipos.** No comparten palabra.
- **Barra inferior:** En vivo, Grupos, el 23, Pronos y Yo. La lámpara magenta se desliza a
  la pestaña activa y se oculta bajo el 23.
- **Corazones de Último en pie:** los de la temporada en rojo y los comprados en azul,
  después de ellos.
- **Un bloqueado** se ve como «Bloqueado», la palabra sola, sin Blobatar y con sus puntos.

## 5. La identidad de los equipos

**Prenda, nunca escudo** (`ui/Prenda.tsx`): jersey para el futbol y casco para la NFL. Cada
equipo guarda dos colores y un patrón: liso, rayas, aros, banda, mitades o chevrón. El casco
es el de `docs/etapa-3/recursos/casco.svg`: carcasa en el color primario, franja y orificio
en el secundario, barra gris.

Los colores oficiales son un dato utilizable; el escudo es marca ajena y no aparece en
ninguna pantalla nuestra, tampoco en En vivo. Lo mismo vale para los logotipos de liga y
para las imágenes de las tiendas, donde además los colores de las prendas son inventados.

## 6. Los personajes

- **El 23.** Es un trazo (`marca/veintitres.ts`), no texto: no depende de que la fuente haya
  cargado. Icono: fondo blanco y el 23 magenta, **sin marco** en iOS y en Android
  (el marco rosa se quitó en Android el 4 y en iOS el 7 de diciembre de 2026).
- **Blobatar** (`ui/Blobatar.tsx`, `BlobatarGrande.tsx`): silueta de gelatina con brillo,
  contorno oscuro, ojos, y manos y pies de línea curva. Su ADN sale de un número por persona
  que se guarda al nacer la cuenta: decide silueta, color, ojos, boca y ritmo, y **no cambia**.
  Hay un solo dibujo: el de las listas es el de cuerpo entero recortado.
- **Accesorios:** 42 piezas en siete ranuras (cabeza, cara, cuello, mano, marco, efecto y
  fondo), una por ranura. Cada pieza es SVG sobre el lienzo de 120 del Blobatar, en tres capas
  (`packages/reglas/src/accesorios.ts`). En la tienda, cada una se ve puesta sobre **tu**
  Blobatar antes de comprarla.
- **Pronos:** el robot, en vector. En el sitio, un cuadro lima de esquinas redondeadas.
- **Chispas** (`ui/Chispa.tsx`): el icono de la moneda. Coin sería el mismo en dorado y hoy
  no se enseña.

## 7. Movimiento

Los resortes viven en `tema.ts`:

| | Valores | Uso |
|---|---|---|
| `gelatina` | amortiguación 9, rigidez 120, masa 1 (unos 800 ms) | Lo que entra con carácter |
| `asentar` | amortiguación 16, rigidez 160, masa 1 | Lo que solo se acomoda |

- **Todo con Reanimated, fuera del hilo de JavaScript.** Los Blobatar animan el contenedor:
  no vuelven a dibujar el SVG.
- **Con «reducir movimiento», todo se queda quieto** o se cambia por un fundido de 300 ms.
  Sin excepciones: cada animación nueva trae su versión quieta.
- **Los Blobatar tiemblan cada uno a su ritmo y desfasados**, para que una lista no se mueva
  al unísono. Solo el grande parpadea. Las muestras de la tienda no se mueven: son una
  rejilla para comparar.
- **El arranque:** el 23 cae desde arriba, se aplasta (1.28 de ancho, 0.68 de alto), rebota
  y se asienta, en 2.5 s. Con sesión sube encogiéndose; sin sesión viaja a su sitio en la
  pantalla de entrar. Un solo 23 en pantalla, nunca dos.
- **Sin sesión, pelota libre:** el 23 bota de pared a pared en la franja de arriba de la
  entrada, con gravedad y aplastón.
- **El girador de recarga gira solo cuando alguien jala** (`ui/recarga.ts`).
- En el sitio, la curva de salida es `cubic-bezier(.22, 1, .36, 1)`.

## 8. Texto

- Español de México, de tú. Corto y concreto: «Cierra en», «Llevas 2 de 3», «Te lo llevas».
- **Ningún texto en el JSX.** `es.ts` y `en.ts` en la app; los `*-textos.ts` en el sitio.
- Comillas angulares «así» en español.
- Una explicación que importa se pinta: nada vive solo en un `title` o en pasar el cursor.
- Lo que viene del proveedor se dice que es del proveedor («antes del partido», «según el
  proveedor»).
- Siempre que aparecen Chispas junto a algo que parezca premio, va la nota: no tienen valor
  en dinero ni se pueden canjear.

## 9. Imágenes para las tiendas

`scripts/tienda-apple.mjs` las dibuja con Playwright y `sharp`. Medidas de Apple leídas el 4
de diciembre de 2026: encabezado 21:9 a 3840 × 1646, resultados de búsqueda 3:2 a 3840 × 2560,
universal 16:9 a 5244 × 2950; PNG **sin canal alfa**; lo importante dentro de la zona segura;
sin precios, direcciones web ni nombres de otras plataformas. Tres variantes: A · El marcador,
B · El 23 y C · Tinta.

## 10. Cómo se decide algo nuevo

1. Artefacto con tres variantes, con datos reales y a 390 px.
2. Braulio elige o mezcla; se anota en `docs/etapa-N/decisiones.md` con la fecha.
3. Se construye con las piezas de `ui/` y los valores de `tema.ts`.
4. Si la decisión cambia una regla general, se actualiza este documento.

Las skills de `.claude/skills/` aconsejan; no mandan. Este documento va por delante.
