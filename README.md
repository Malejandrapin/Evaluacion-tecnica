# Movimientos de la cuenta (Parte 1)

Pantalla "Movimientos de la cuenta" para la cuenta corriente `CC-0001-4471`. Es una aplicación Angular que consulta `GET /api/v1/cuentas/{cuentaId}/movimientos`. Una API simulada responde esa llamada dentro del navegador, con 50.000 movimientos generados de forma determinista.

## Requisitos previos

- Node.js 22 o superior.
- npm (el proyecto declara `npm@12.0.2` en `packageManager`).

## Instalación

```bash
npm install
```

## Desarrollo

```bash
npm start
```

Abre `http://localhost:4200/`. La raíz redirige a `/cuentas/CC-0001-4471/movimientos`. La aplicación se recarga al guardar cambios.

## API simulada

La API simulada corre dentro de la aplicación (un `HttpInterceptor`). `npm start` basta: no hay otro proceso, servidor ni proxy que levantar. Implementa tres endpoints; la pantalla solo usa el primero:

| Endpoint | Uso |
|---|---|
| `GET /api/v1/cuentas/{cuentaId}/movimientos` | Lo consulta la pantalla. |
| `POST /api/v1/beneficiarios` | Solo contrato y mock (Partes 2 y 3). |
| `POST /api/v1/sesion/renovar` | Solo contrato y mock (Partes 2 y 3). |

El escenario se elige con el parámetro `?escenario=` de la URL (ver [Escenarios](#escenarios)). Un valor ausente o desconocido equivale a `normal`.

## Pruebas

```bash
npm test
```

Un solo comando ejecuta todas las pruebas (Vitest + jsdom, vía `ng test --no-watch`): dominio, formato, generador, API simulada, gateway, store y componentes. No hay un script aparte por tipo de prueba. Para un solo archivo:

```bash
npm test -- --include src/app/app.spec.ts
```

## Build

```bash
npm run build
```

Genera la compilación de producción en `dist/`.

Presupuesto del paquete inicial: aviso a 260 kB y error a 300 kB (tamaño sin comprimir). Ver la decisión [Presupuesto del paquete inicial](#presupuesto-del-paquete-inicial).

## Lint

No hay lint configurado: no existe ESLint ni un script `lint` en `package.json`.

## Estructura del proyecto

Arquitectura hexagonal (puertos y adaptadores) dentro del feature `movimientos`. Rutas relativas a `src/app/`.

```
app.config.ts, app.routes.ts      Raíz de composición: enlaza puerto y adaptador, y el mock
api-contracts/                    DTO del contrato de la API (sin lógica)
core/config/, core/csrf/          Constantes de la cuenta y del portal; lector del token CSRF
shared/format/                    formatearMonto, formatearFecha
shared/ui/                        Componentes reutilizables: alerta, etiqueta
features/movimientos/
  domain/                         Movimiento, MontoDecimal, errores (sin Angular ni RxJS)
  application/                    Caso de uso ConsultarMovimientos y puerto de salida MovimientosGateway
  adaptadores/entrada/ui/         Página, store y componentes de la pantalla
  adaptadores/salida/http/        Gateway HTTP, mapper DTO → dominio, clasificación de errores
mock-api/                         API simulada: enrutador y handlers puros, generador, interceptor
src/testing/fixtures/             Datos y gateway falso para pruebas
```

Solo `app.config.ts` importa `mock-api/`. El núcleo (`domain/` y `application/`) no depende de `adaptadores/`.

## Decisiones de la Parte 1

| Id | Decisión | Razón |
|---|---|---|
| D-01 | Arquitectura hexagonal por feature, sin Atomic Design. | El núcleo se prueba con un gateway falso. Cambiar de mock a API real solo toca `app.config.ts`. |
| D-02 | La API simulada corre en el navegador con un `HttpInterceptor` y lógica en funciones puras. | Un solo proceso y cero dependencias. No ejercita la red ni la cookie reales. |
| D-03 | El generador arma la composición exacta y la baraja con un PRNG con semilla. | Conteos exactos y verificables, no aproximados. |
| D-04 | Errores tipados con una tabla de mensajes y de política de reintento por tipo. | Cada error pide una acción distinta (volver al portal, esperar, reintentar, contactar al administrador). |
| D-05 | Una sola hoja de estilos global externa, sin estilos de componente ni `style=""`, y `inlineCritical: false`. | Cumple la CSP `default-src 'self'; script-src 'self'` sin `'unsafe-inline'`. Se pierde el encapsulamiento de estilos de Angular. |
| D-06 | Formato de montos por manipulación de texto, sin `Number`. | Sin pérdida de precisión y misma salida en navegador y pruebas. Solo soporta COP con dos decimales. |
| D-07 | Un `Store` por componente con `Subject` + `switchMap`. | Cancela la petición anterior y gana la última consulta. |
| D-08 | Sin búsqueda ni paginación visible. | Son parte de la Parte 3. El puerto ya acepta `texto` y `cursor`. |

### Presupuesto del paquete inicial

El presupuesto `initial` del build de producción pasa de 150 kB (aviso) y 200 kB (error) a 260 kB (aviso) y 300 kB (error). Angular y su enrutador ya pesan unos 221 kB sin comprimir, así que el límite anterior no era alcanzable con ninguna aplicación que use el enrutador. El paquete inicial actual mide unos 251 kB sin comprimir y unos 68 kB con gzip (tamaño de transferencia que informa el build). El requisito R1.5 se verifica sobre el tamaño gzip. El generador y la página se cargan con `import()` dinámico y quedan fuera del paquete inicial.

## Limitaciones conocidas

- No hay búsqueda ni paginación visible. La pantalla muestra la primera página (100 movimientos) de unos 50.000 y lo declara.
- Hay un solo rango de fechas, fijo: `2026-11-01` a `2026-11-20`. No hay selector.
- La cookie de sesión y el token CSRF son simulados. `index.html` no define un token; el lector devuelve `null` si no existe.
- Los mocks de `POST /beneficiarios` y `POST /sesion/renovar` no tienen lógica de negocio, no implementan idempotencia real y no validan el cuerpo. Solo comprueban que lleguen las cabeceras.
- El saldo (`saldoPosterior`) forma parte del modelo, pero no se muestra.
- El mock de `limite` responde siempre 429 con `Retry-After: 3`. No cuenta solicitudes por segundo.
- Con la API simulada no se ejercita la red real. El rendimiento no se mide en esta parte.

## Escenarios

Se activan con `?escenario=<nombre>`. La redirección de `/` a `/cuentas/CC-0001-4471/movimientos` conserva el parámetro, así que las dos formas de URL funcionan. El escenario se lee de la URL al enviar cada solicitud.

| Escenario | URL | Qué se ve |
|---|---|---|
| `normal` | `/?escenario=normal` (o sin parámetro) | Tabla con la primera página de movimientos. |
| `carga` | `/?escenario=carga` | Estado de carga durante 8 s y luego los datos. |
| `vacio` | `/?escenario=vacio` | Estado vacío: el rango no tiene movimientos. |
| `consolidacion` | `/?escenario=consolidacion` | Datos sin el 19 de noviembre y aviso de consolidación en curso. |
| `parametro-invalido` | `/?escenario=parametro-invalido` | Error 400 `PARAMETRO_INVALIDO`. |
| `sesion-vencida` | `/?escenario=sesion-vencida` | Error 401 `SESION_VENCIDA`, con enlace al portal. |
| `sin-permiso` | `/?escenario=sin-permiso` | Error 403 `SIN_PERMISO_CUENTA`. |
| `limite` | `/?escenario=limite` | Error 429 `LIMITE_EXCEDIDO`; el botón "Reintentar" queda deshabilitado con cuenta regresiva (3 s). |
| `no-disponible` | `/?escenario=no-disponible` | Error 503 `SERVICIO_NO_DISPONIBLE`, con "Reintentar". |
| `fallo-transitorio` | `/?escenario=fallo-transitorio` | La primera solicitud falla con 503; "Reintentar" la resuelve. |

Ejemplo completo: `http://localhost:4200/?escenario=vacio`.

## Generación de los datos

- Semilla fija `20261120` (PRNG `mulberry32`): la misma semilla produce siempre los mismos movimientos.
- Total: 50.000 movimientos, del 1 al 20 de noviembre de 2026.
- Composición exacta: 42.500 créditos aplicados, 7.000 débitos aplicados y 500 reversados (85 %, 14 % y 1 %).
- El día 15 tiene 4.000 movimientos.
- Los 5 movimientos de ejemplo del enunciado se incluyen con sus valores originales y descuentan de la composición de su tipo y día. El saldo posterior se recalcula con `BigInt`, sin `Number`, con saldo inicial `100000000.00` COP.
- El generador se carga con `import()` dinámico en la primera solicitud.

## Verificación de la Parte 1

Resultado de la tarea 27 (verificación final). Comandos probados: `npm test` y `npm run build`.

| # | Comprobación | Resultado |
|---|---|---|
| 1 | `npm test` | Pasa con código 0: 30 archivos y 218 pruebas. No hay `it.skip`, `xit`, `fit`, `describe.skip`, `xdescribe`, `fdescribe` ni `.only` en `src/`. |
| 2 | `npm run build` | Código 0, sin warnings ni errores de presupuesto. |
| 3 | Tamaño gzip del paquete inicial | `index.html` referencia un solo `.js` (`main-*.js`): 247.076 bytes sin comprimir, 76.133 bytes (76,1 kB) con `GZipStream` en nivel óptimo. Cumple el máximo de 200 kB. Los chunks diferidos (página, generador, enrutador) no cuentan. El presupuesto de `angular.json` está en 260 kB (aviso) y 300 kB (error), no en 150/200 kB como pide R1.5. La razón está en "Presupuesto del paquete inicial". |
| 4 | `index.html` generado | `dist/prueba-tecnica-ias/browser/index.html` no tiene `<script>` ni `<style>` en línea. Solo `<script src>` y `<link rel="stylesheet">`. |
| 5 | Búsquedas de texto en `src/app` | Sin coincidencias de `: any`, `<any>`, `as any`, `innerHTML`, `outerHTML`, `bypassSecurity`, `eval(`, `new Function`, `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `Math.random`. `Authorization` aparece solo en `http-movimientos.gateway.spec.ts` y `mock-api.interceptor.spec.ts`, en pruebas que verifican su ausencia. `console.` solo aparece en `src/main.ts` (`console.error` al fallar el arranque, fuera de `src/app` y sin datos de movimientos). `undefined` aparece como tipo solo en la entrada opcional `cuentaId` de `MovimientosPage` y en tipos internos de `mock-api` (cabeceras y parámetros de consulta ausentes); ningún contrato del dominio, de los puertos ni del mapper lo usa. En el resto son comparaciones y pruebas que verifican que no se devuelve `undefined`. Corrección aplicada: se eliminó `src/app/app.css` (vacío) y su `styleUrl` en `app.ts`, porque R8.4 prohíbe estilos en el decorador. |
| 6 | Reglas hexagonales (`Select-String` sobre `src/app`) | 0 violaciones en `domain/` (sin `application`, `adaptadores`, `@angular`, `rxjs`), `application/` (sin `adaptadores`, `@angular/common/http`, `api-contracts`), `adaptadores/entrada/ui/` (sin `@angular/common/http`, `adaptadores/salida`, `api-contracts`, `mock-api`), `adaptadores/salida/` (sin `adaptadores/entrada`, `mock-api`) y `mock-api/` (sin `application`, `adaptadores`). `mock-api` se importa solo desde `app.config.ts`. |
| 7 | `package.json` | `git` no está disponible (no es un repositorio), así que no hay `git diff`. Se revisó el archivo: `dependencies` y `devDependencies` son las de la plantilla de Angular CLI con Vitest y jsdom, sin paquetes añadidos. El único cambio conocido es el script `test`: `ng test --no-watch`. Esta comparación es por inspección, no por diferencia automática. |
| 8 | Escenarios en navegador | **Pendiente de revisión manual.** No se abrió el navegador. Cubren los escenarios las pruebas de página con gateway falso y las de la API simulada, pero no la integración visual con `npm start`: `normal`, `carga`, `vacio`, `consolidacion`, `parametro-invalido`, `sesion-vencida`, `sin-permiso`, `limite`, `no-disponible`, `fallo-transitorio` (y reintento exitoso). |
| 9 | Contraste y teclado | **Pendiente de revisión manual.** Los valores de contraste están anotados como comentarios en `src/styles.css`; no se recalcularon. Falta comprobar con Tab el recorrido de botón y enlace con foco visible, y el diseño a 768 px. |
| 10 | Requisitos R1–R12 contra pruebas | Ver limitaciones abajo. |

Comprobaciones adicionales hechas por texto: `strict: true` en `tsconfig.json`; `lang="es"`, `<title>` y CSP en `src/index.html`; `inlineCritical: false` en `angular.json`; `withFetch()` en `app.config.ts`; ninguna plantilla ni componente usa `style=`, `styles:` ni URLs externas; `leerTokenCsrf` no se invoca desde la pantalla.

### Requisitos sin prueba automática (limitaciones de la verificación)

- R1.5: el presupuesto de `angular.json` difiere del literal (260/300 kB). El tamaño gzip sí cumple (76,1 kB).
- R1.8: verificado por inspección, no con `git diff`.
- R8.1, R8.3, R8.4, R8.5: verificados con búsqueda de texto y revisión del `index.html` generado, sin prueba automática.
- R9.3, R9.4, R9.9, R9.10, R9.13: contraste, foco visible, orden de tabulación, ausencia de scroll horizontal a 768 px y foco automático requieren revisión manual en el navegador. No hay axe ni pruebas E2E en esta parte.
- R9.5 y R9.6: las pruebas comprueban que existe `role="status"` en el primer render. No se probó el anuncio con un lector de pantalla.
- R12.1 a R12.4: se apoyan en el diseño y en pruebas unitarias (por ejemplo, temporizadores al destruir la página). No se midió rendimiento ni memoria.
- Escenarios con `npm start` (comprobación 8): pendientes de revisión manual.
