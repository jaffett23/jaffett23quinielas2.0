# Etapa 3 · Decisiones del sistema de diseño

Se actualiza conforme se valida cada paso.

## Paso 1 · Dirección visual (validada el 28 de noviembre de 2026)

Artefacto: `03-direccion.html`.

| Tema | Decisión |
|---|---|
| Material | Vidrio de la dirección A (Cristal): superficies translúcidas con borde de luz, sobre blanco puro con luz magenta y azul hielo |
| Tipografía | Bricolage Grotesque en títulos y cifras; DM Sans en texto |
| Colores | Magenta `#EF3093`, tinta `#0C0B12`, azul `#1F86EA` (pestaña seleccionada), hielo `#5CB0FF`, lima `#D8FF5E` (cuenta atrás y barra de la IA) |
| Recuadro de liga | Anillo, con el aro de avance de hielo a magenta |
| Partidos | De dos en dos; un equipo por renglón con su casilla a la derecha. La casilla sin marcador lleva borde punteado neutro |
| Botón 23 | Círculo magenta con la cifra en blanco, cifra grande |
| Dentro de una liga | Sin selector de juegos. Una X pequeña dentro del recuadro de la liga, arriba a la derecha, regresa a Home |
| Iconos del menú | En vivo y Yo de la familia Duotono, Grupos de Marcador, IA de Cancha. Azul al seleccionarse |
| Lámpara | Barra magenta que se desliza a la pestaña activa; se oculta bajo el 23 |

## Paso 2 · Identidad de equipos (validada el 28 de noviembre de 2026)

Artefacto: `04-identidad-equipos.html`.

- Concepto A, Prenda: jersey para el futbol y casco para la NFL.
- Cada equipo guarda dos colores y un patrón (liso, rayas, aros, banda, mitades, chevrón).
- El casco es el que aportó Braulio, variante angular: `recursos/casco.svg`. Carcasa en el
  color primario, franja y orificio en el secundario, barra gris.

## Paso 3 · Rival de IA y moneda (validado el 28 de noviembre de 2026)

Artefacto: `05-rival-y-moneda.html`.

| Tema | Decisión |
|---|---|
| Personaje | Versión A, Continuidad: el robot de los videos de la v1, redibujado en vector |
| Nombre | **Pronos** (usuario `Pronos23`). Sin verificar en el IMPI ni en las tiendas |
| Moneda gratuita | **Chispas**. Se gana jugando; sirve para accesorios, vidas y cuotas de grupo |
| Moneda de pago | **Coin**. El mismo icono de Chispas en dorado. Se compra; sirve para accesorios y vidas |
| Restricción | Coin **no** puede usarse en cuotas de grupo ni en pozos (confirmado) |

## Paso 4 · Blobatar (validado el 28 de noviembre de 2026)

Artefacto: `06-blobatar.html`.

- Silueta orgánica de gelatina con brillo y ojos de la variante Gota.
- Contorno oscuro de la variante Slime.
- Manos y pies de línea curva, mismo grosor y remate redondeado.
- El ADN (un número por usuario) decide silueta, color, ojos, boca y ritmo. No cambia.
- Accesorios de muestra: corona de racha, gorra, lentes, marco y efecto.

## Paso 5 · Logo animado (validado el 28 de noviembre de 2026)

Artefacto: `07-logo-animado.html`. Variante elegida: **C, Gelatina**.

| Momento | Qué pasa |
|---|---|
| 0.0 s | El 23 cae desde arriba |
| 0.6 s | Toca, se aplasta (1.28 de ancho, 0.68 de alto) y rebota |
| 1.8 s | Queda quieto al centro |
| 2.2 s | Sube al 18 % del alto de la pantalla y se encoge al 62 % |
| 2.5 s | Empieza a aparecer lo que va debajo |
| Bucle | Tiembla como gelatina cada 2.8 s |

Implementado en `apps/movil/src/marca/Logo23.tsx` con Reanimated y react-native-svg: el
mismo código en iOS, Android y web, sin Lottie. Con «reducir movimiento» aparece ya
colocado y quieto. El trazo del 23 está en `apps/movil/src/marca/veintitres.ts`.

Pendiente: que la pantalla de arranque del sistema muestre el 23 quieto y centrado, para
que el relevo con la animación no se note. Requiere compilar la app.

## Paso 6 · Catálogo de componentes (validado el 28 de noviembre de 2026)

Artefacto: `08-catalogo.html`.

| Familia | Variante elegida |
|---|---|
| Botones | B · Redondeado (radio de 14) |
| Estados | A · Tinte |
| Formularios | A · Vidrio |
| Tablas | B · Densa |
| Pestañas | A · Píldora |
| Modales | C · Flotante |
| Animaciones | C · Gelatina, más lentas que en el catálogo (se sube de 620 a unos 800 ms) |

La barra inferior y la barra de jornadas ya estaban decididas. Con esto se cierra la Etapa 3.
