# Etapa 1 · Paso 2 — Proveedores de datos deportivos y base de datos

Estado: **validado el 28 de noviembre de 2026** (opción C y base nueva). Precios consultados el 28 de noviembre de 2026.
Los marcados con (*) vienen de sitios de terceros y hay que confirmarlos en la página
oficial del proveedor antes de contratar.

## 1. Qué necesita la Fase 1

| Necesidad | Detalle |
|---|---|
| Ligas | NFL, Liga MX, LaLiga, Premier League, Serie A, Champions League |
| Calendario y resultados | Para puntuar Quiniela y Survivor |
| En vivo | Marcador, minuto y eventos (goles, tarjetas), con 15-60 s de retraso |
| Ficha del partido | Posición en la tabla, últimos 3 resultados, estadio, clima, probabilidad de victoria |
| Rival de IA | Momios y estadísticas antes de cada partido |
| Noticias | Titulares con enlace a la fuente |
| Fase 2 | Estadísticas por jugador (Fantasy), jugada a jugada, más ligas |

## 2. Las tres opciones

### Opción A — Gratuita: ESPN (lo que usa la v1)

| | |
|---|---|
| Costo | 0 USD |
| Cobertura | Las 6 ligas, en vivo, momios, noticias |
| A favor | Ya está integrada y aislada en `lib/proveedores/` de la v1 |
| En contra | No es una API oficial: sin contrato, sin documentación y sin garantía. Puede cambiar o cerrarse sin aviso (ya cambió el 15 de septiembre de 2026). No hay permiso para uso comercial. |

No sirve como base de una app que va a mostrar anuncios o vender moneda virtual. El
propio documento de la v1 ya dice "migrar a API-Sports antes de monetizar".

### Opción B — De paga: Sportmonks (futbol) + un proveedor aparte para NFL

| | |
|---|---|
| Costo futbol | Starter 29 EUR/mes por 5 ligas (*). Las 5 ligas de futbol de Fase 1 caben justo. |
| Fase 2 | Growth 99 EUR/mes por 30 ligas (*) |
| NFL | Sportmonks no la cubre; hay que sumar otro proveedor |
| A favor | Datos de futbol muy completos, buena documentación, prueba de 14 días |
| En contra | Agregar la sexta liga de futbol triplica el precio. Dos proveedores desde el día uno. Falta confirmar que Liga MX y Champions entren en el plan Starter. |

Descartado de esta categoría: SportsDataIO. Su licencia comercial es por cotización y la
referencia pública ronda los 16,000 USD al año, fuera de presupuesto.

### Opción C — Recomendada: API-Sports como principal + ESPN de respaldo

| Pieza | Proveedor | Costo mensual |
|---|---|---|
| Futbol (5 ligas y las de Fase 2) | API-Football, plan Pro, 7,500 peticiones al día | 19 USD (*) |
| NFL | API-NFL (misma casa, suscripción aparte), plan Pro | 19 USD (*) |
| Respaldo | ESPN, solo si el principal falla | 0 |
| Momios y probabilidad | Incluidos en API-Football y API-NFL | 0 |
| Noticias | Titulares por RSS con enlace a la fuente | 0 |
| Clima | Open-Meteo comercial o equivalente | por confirmar |
| **Total datos** | | **cerca de 40 USD más clima** |

Por qué esta:

- El precio no depende del número de ligas. Activar Ligue 1 y las 5 ligas de América
  Latina en Fase 2 no cuesta más.
- 7,500 peticiones al día alcanzan: una sola petición trae todos los partidos en vivo
  de futbol, así que consultar cada minuto durante todo el día gasta 1,440.
- Incluye alineaciones, eventos, tabla de posiciones, estadísticas por jugador y momios,
  que es lo que piden la ficha del partido, el rival de IA y más adelante Fantasy.
- Si hiciera falta más volumen, el siguiente plan es de 75,000 peticiones al día por
  29 USD (*).

Lo que no resuelve:

- No trae noticias; por eso van por RSS.
- El detalle jugada a jugada de la Fase 2 (campo gráfico, curva en tiempo real) habrá
  que evaluarlo entonces; puede requerir otro proveedor.
- La calidad real de Liga MX (minuto a minuto, alineaciones) hay que medirla antes de
  pagar. El plan gratuito da 100 peticiones al día para probar.

## 3. Presupuesto operativo estimado

| Concepto | USD al mes |
|---|---|
| Supabase Pro (ya contratado) | 25 |
| Vercel Pro (ya contratado) | 20 |
| Datos deportivos (opción C) | cerca de 40 |
| LLM del rival de IA | 5-15 (estimación propia, por medir) |
| Clima comercial | por confirmar |
| **Total** | **cerca de 90-100, más clima** |

Queda dentro del rango de 50-200 USD.

Nota: la v1 usa el plan gratuito de Open-Meteo, que es solo para uso no comercial. Con
anuncios o venta de moneda hay que pasar a un plan comercial o cambiar de proveedor.

## 4. Base de datos: una nueva para la v2

Recomendación: **crear un proyecto nuevo de Supabase para la v2** y migrar los datos
de la v1 el día del relevo.

| Criterio | Misma base de la v1 | Base nueva (recomendada) |
|---|---|---|
| Riesgo durante el desarrollo | Tres meses de cambios de esquema sobre la base que usan los jugadores actuales | La v1 sigue intacta hasta el relevo |
| Esquema | Arrastra 74 migraciones y reglas que cambian (cierre, Survivor de 5 vidas, grupos con modalidad, moneda) | Limpio, diseñado para Fase 1 y preparado para Fase 2 |
| Cuentas | Sin migración | Se copian con sus contraseñas; nadie tiene que registrarse de nuevo |
| Volumen a migrar | — | 29 usuarios y unas 2,800 predicciones: una tarde de trabajo |
| Entorno de pruebas | La beta de la v1 escribe en producción | Desarrollo y producción separados desde el inicio |
| Costo | 0 | Cerca de 10 USD al mes extra mientras convivan las dos |

Tras el relevo, la base de la v1 se pausa y deja de costar.

## 5. Decisiones que se piden

1. ¿Opción C como proveedor de datos?
2. ¿Base nueva para la v2?
3. Para medir Liga MX antes de pagar: crear una cuenta gratuita en API-Sports y guardar
   la llave como secreto del entorno.
