# Etapa 2 · Paso 3 — Base nueva y esqueleto del repositorio

Estado: **validado el 28 de noviembre de 2026**. Hecho el 28 de noviembre de 2026.

## Qué existe

| Pieza | Estado |
|---|---|
| Base `jaffett23-v2` (Supabase, us-east-1) | 51 tablas, RLS en todas, 6 migraciones aplicadas |
| `packages/reglas` | Puntuación, orden de tablas y Último en pie · 23 pruebas en verde |
| `packages/datos` | Cliente de Supabase. Los tipos generados de la base están pendientes |
| `apps/movil` | Expo SDK 58. Pantalla de arranque que lee las ligas de la base |
| `apps/sitio` | Next.js 16. Página de arranque |

## Qué se comprobó

- Las pruebas de las reglas pasan (23 de 23).
- La comprobación de tipos pasa en los cuatro paquetes.
- La app exporta su versión web y, abierta en un navegador a 390 px, muestra las seis
  ligas leídas de la base, sin errores.
- El sitio compila.
- Sin sesión se puede leer el catálogo y nada más: `config`, `ids_proveedor`, `perfiles`
  y `monedas_libro` devuelven vacío; `guardar_prediccion` y `monedas_asentar` contestan
  permiso denegado.

## Qué no se comprobó

- La app en un teléfono: falta compilar la app de desarrollo.
- Las funciones con sesión (guardar predicción, elegir en Último en pie, comprar, grupos):
  no hay usuarios ni partidos todavía. Sus pruebas llegan con la ingesta de datos.

## Informe de seguridad de Supabase

- 4 avisos informativos: tablas con RLS y sin políticas (`avisos_log`, `config`,
  `ids_proveedor`, `usos`). Es intencional: solo las lee el servidor.
- 10 avisos de funciones con privilegios ejecutables con sesión. Es intencional: son el
  único camino de escritura y cada una valida a quien llama.
- 1 aviso real, corregido en la migración 006: una función de disparador era ejecutable
  desde fuera.

## Pendiente antes de construir pantallas

- Generar los tipos de TypeScript de la base en `packages/datos/src/tipos.ts`.
- Cuenta de Expo y primera app de desarrollo (gasta 1 compilación de iOS).
- Llave de API-Sports para medir Liga MX y escribir la ingesta.

## Regla confirmada

En una eliminatoria decidida por penales, el marcador puntuable es el empate. El punto
de resultado lo gana quien pronosticó empate o quien pronosticó que ganaba el equipo
que pasó en la tanda. El empate exacto vale 3.
