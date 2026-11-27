# Etapa 2 · Paso 1 — Stack y estrategia de compilaciones

Estado: **validado el 28 de noviembre de 2026**. Versiones consultadas el 28 de noviembre de 2026.

## 1. La decisión de fondo: dejar de envolver la web

La v1 es una web metida en una cáscara. Eso tiene una ventaja real (casi nada necesita
compilar) y un techo: gestos, transiciones, hápticos y rendimiento son los de un
navegador. El objetivo de la v2 (física real, 60/120 fps, estándar Apple) no se alcanza
con ese modelo.

| Opción | Sensación nativa | Compilaciones | Código compartido con la web | Veredicto |
|---|---|---|---|---|
| A. Seguir con web envuelta (Next.js) | Baja | Casi ninguna | Total | No cumple el objetivo de calidad |
| B. **Expo (React Native)** para iOS, Android y web | Alta | Pocas, con actualizaciones OTA | Alto: la misma app corre en la web | **Recomendada** |
| C. Flutter | Alta | Pocas | Bajo en la web; sin reutilizar nada de la v1 | Descartada: otro lenguaje y la web es su punto débil |
| D. Nativo puro (Swift + Kotlin) | Máxima | Muchas | Ninguno | Descartada: tres productos para una persona sin Mac |

## 2. Stack propuesto

| Capa | Elección | Por qué |
|---|---|---|
| App (iOS, Android, web) | Expo SDK 58 · React Native 0.88 · Expo Router · TypeScript | Una sola base de código para las tres plataformas; no requiere Mac |
| Animación y gestos | Reanimated + Gesture Handler | Animaciones fuera del hilo de JavaScript; son las que dan los 60/120 fps |
| Gráficos (Blobatar, logo, identidad de equipos) | Vectorial por código; la librería exacta se decide en la Etapa 3 | Debe verse igual en iOS, Android y web |
| Datos en la app | Supabase JS + TanStack Query | Caché, reintentos y tiempo real sin escribirlo a mano |
| Sitio público y panel | Next.js en Vercel (landing, páginas por liga para buscadores, legales, panel de administración) | La v1 ya posiciona con sus páginas por liga; eso se conserva |
| Servidor | Supabase nuevo: Postgres, Auth, RLS, Storage, Realtime | Decidido en la Etapa 1 |
| Tareas programadas | Crons de Vercel + funciones de Supabase | Ingesta de marcadores, calificación, avisos, pronósticos del rival de IA |
| Notificaciones | Expo Notifications (APNs y FCM) | Un solo envío para las dos plataformas |
| Actualizaciones OTA | EAS Update | Publicar cambios sin compilar ni pasar por revisión |
| Idiomas | i18next, español e inglés | Textos fuera del código, como en la v1 |
| Reglas de negocio | Paquete TypeScript puro con pruebas, compartido por app, sitio y crons | Se reutilizan módulos probados de la v1 (calificación, jornadas, pronóstico) |
| Rival de IA | API de Claude desde el servidor | Pronóstico con datos y momios; texto del resumen post-jornada |

Estructura del repositorio:

```
apps/movil     la app de Expo (iOS, Android y la versión web de la app)
apps/sitio     Next.js: landing, páginas por liga, legales, panel de administración, crons
packages/reglas  puntuación, jornadas, Survivor, moneda · puro y con pruebas
packages/datos   tipos de la base y cliente de Supabase
supabase/        migraciones de la base nueva
```

## 3. Estrategia de compilaciones

Una compilación solo hace falta cuando cambia código nativo (una librería nativa nueva,
permisos, iconos, versión del SDK). Todo lo demás (pantallas, lógica, estilos, textos)
viaja por OTA.

| Recurso | Cupo gratuito | Uso previsto |
|---|---|---|
| EAS Build | 30 al mes, hasta 15 de iOS | La app de desarrollo y las versiones de tienda |
| GitHub Actions con Mac (el flujo de la v1) | Cerca de 15 al mes | Reserva |
| Android local o en GitHub Actions con Linux | Sin límite práctico | Compilaciones de Android sin gastar cupo |
| EAS Update | 1,000 usuarios activos al mes | Todas las entregas que no tocan código nativo |

Cómo se trabaja día a día:

1. Se compila una vez una **app de desarrollo** para tu iPhone y tu Android. Dura semanas.
2. Cada cambio se ve en esa app al instante, sin compilar.
3. La versión web de la app se revisa en el navegador; ahí puedo verificar yo cada
   pantalla antes de pedirte que la pruebes en el teléfono.
4. Las librerías nativas se eligen todas al inicio para agruparlas en una sola
   compilación.
5. A las tiendas se sube una versión solo cuando cambia lo nativo; lo demás sale por OTA.

Estimación: 3 a 5 compilaciones de iOS al mes durante el desarrollo, frente a un cupo
de 15 más la reserva.

Límites de las actualizaciones OTA: no pueden cambiar código nativo, y las tiendas
exigen que no cambien el propósito de la app. Corregir, pulir y agregar pantallas sí
se puede.

## 4. Lo que se conserva y lo que se rehace

| Se conserva de la v1 | Se rehace |
|---|---|
| Reglas puras y sus pruebas (puntuación, jornadas, agrupación, pronóstico del modelo) | Toda la interfaz |
| Lógica de ingesta y capa de proveedores, adaptada a API-Sports | Esquema de la base |
| Páginas públicas por liga y posicionamiento en buscadores | Cáscara de iOS y TWA de Android |
| Identificadores de las apps en las tiendas, dominio y correo | Navegación y sistema de diseño |
| Live Activities: el concepto y el contrato | Su implementación, con el soporte de widgets de Expo |

## 5. Riesgos

| Riesgo | Mitigación |
|---|---|
| El efecto Liquid Glass nativo no existe igual en Android ni en web | Material propio con desenfoque y brillo; el nativo de iOS solo donde esté disponible. Se prueba en la Etapa 3. No verifiqué aún la librería de Expo para este efecto. |
| Reemplazar una app aprobada por otra distinta bajo la misma ficha | Misma función y mismo identificador; notas de revisión actualizadas |
| Sin Mac no hay simulador de iOS | App de desarrollo en tu iPhone y revisión en web |
| 1,000 usuarios activos de OTA gratis | Con 29 usuarios hoy hay margen; el siguiente plan cuesta 19 USD al mes |
| Widgets, reloj y CarPlay | Soportados por Expo desde el SDK 56 para widgets y Live Activities; van después del lanzamiento |

## 6. Decisiones que se piden

1. ¿Expo como base única para iOS, Android y la versión web de la app?
2. ¿Next.js se queda para el sitio público, las páginas por liga y el panel?
3. ¿Repositorio único con la estructura de arriba?
