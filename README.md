# Portal Empresas: movimientos y beneficiarios

Aplicación Angular para consultar los movimientos de la cuenta corriente `CC-0001-4471` e inscribir beneficiarios. Incluye una API simulada en el navegador que implementa los tres endpoints de `RETO-TECNICO.md` §4.2 y genera 50.000 movimientos de forma determinista.

## Requisitos previos

- Node.js 22 o superior.
- npm. El proyecto declara `npm@12.0.2` en `packageManager`.

## Instalación y ejecución

```bash
npm install
npm start
```

Abre `http://localhost:4200/`. La raíz redirige a `/cuentas/CC-0001-4471/movimientos` y conserva el parámetro `?escenario=`.

## Pruebas y build

```bash
npm test
npm run coverage
npm run build
```

`npm test` ejecuta una sola pasada de Vitest con jsdom mediante `ng test --no-watch`. Las suites están separadas del código fuente bajo `test/app/`, replicando el árbol de `src/app/`. Para ejecutar un archivo:

```bash
npm test -- --include ../test/app/app.spec.ts
```

`npm run coverage` ejecuta las mismas pruebas con cobertura V8 y genera el informe en `coverage/`.

La verificación actual pasa con **34 archivos y 296 pruebas**. No hay lint configurado; `axe-core` es una dependencia de desarrollo añadida para la auditoría automática de accesibilidad.

## API simulada

La API corre dentro de un `HttpInterceptor`; no requiere servidor ni proxy adicional.

| Endpoint | Implementación |
|---|---|
| `GET /api/v1/cuentas/{cuentaId}/movimientos` | Validación, búsqueda, cursor, escenarios y datos deterministas. |
| `POST /api/v1/beneficiarios` | CSRF, UUID v4, validación acumulada, idempotencia, clave dinámica, duplicados y alta. |
| `POST /api/v1/sesion/renovar` | Validación y rotación del CSRF vigente y renovación de sesión. |

Las rutas o combinaciones de método y ruta no reconocidas devuelven `404 NO_ENCONTRADO`. El interceptor carga los 50.000 movimientos únicamente para el GET que los necesita.

### Estado de sesión simulado

Cada instancia creada por `crearMockApiInterceptor` tiene un `EstadoSimulacion` propio e inyectable en pruebas. El estado vive solo en memoria y contiene:

- vencimiento de la sesión, inicialmente cinco minutos después de crear la instancia;
- token CSRF vigente y secuencia de rotación;
- timestamps del límite de solicitudes;
- intentos y bloqueo de la clave dinámica;
- respuestas idempotentes con su fecha de creación;
- beneficiarios inscritos y secuencia de IDs;
- control del primer fallo transitorio.

Una recarga completa crea otra instancia: se pierden beneficiarios, intentos, idempotencia, rate limit y tokens rotados. No se usa `localStorage`, `sessionStorage`, IndexedDB ni otra persistencia del navegador.

El contrato real transporta la sesión en una cookie `HttpOnly`, `Secure` y `SameSite=Strict`. JavaScript no puede crear ni leer una cookie `HttpOnly`; por eso este mock modela únicamente el estado que mantendría el servidor, dentro de la instancia del interceptor. No afirma ni intenta simular una cookie `HttpOnly` real.

El enrutador captura un único instante por petición. Después de reconocer la ruta:

1. devuelve `401 SESION_VENCIDA` si el reloj alcanzó el vencimiento o si está activo el escenario `sesion-vencida`;
2. aplica el límite común;
3. ejecuta el handler;
4. ante cualquier `2xx`, renueva la sesión a ese instante más cinco minutos y añade `X-Sesion-Vence-En` en ISO 8601 con zona `-05:00`.

No se envía cabecera `Authorization`.

### CSRF

El token inicial es el dato simulado:

```text
DATO_SIMULADO-csrf-token-inicial
```

Está declarado en `src/index.html` como `<meta name="csrf-token">` y coincide con `CSRF_TOKEN_INICIAL_SIMULADO` de `estado-simulacion.ts`.

- Beneficiarios exige que `X-CSRF-Token` coincida exactamente con el token vigente; si falta o difiere, responde `403 CSRF_INVALIDO`.
- Renovar sesión conserva la compatibilidad contractual: token ausente o incorrecto responde `401 SESION_VENCIDA`.
- Cada renovación exitosa emite un token distinto (`DATO_SIMULADO-csrf-token-rotado-N`) e invalida el anterior.
- `venceEn` del cuerpo coincide exactamente con `X-Sesion-Vence-En` y con el vencimiento guardado.

Al recargar la aplicación se restablecen tanto el meta inicial como el estado en memoria.

### Límite común

El límite es común a los tres endpoints: **10 solicitudes en una ventana móvil de 1 segundo por instancia de sesión**. Las diez primeras se procesan. La undécima responde:

```json
{"codigo":"LIMITE_EXCEDIDO"}
```

con `Retry-After` entero. Las solicitudes rechazadas por el límite no se agregan a la ventana. El escenario `limite` sigue disponible y responde siempre `429` con `Retry-After: 3` en cualquiera de los tres endpoints.

### GET movimientos

Parámetros implementados:

- `desde` y `hasta` obligatorios y válidos, con un máximo de 31 días entre ambos;
- `texto` opcional, vacío o con un mínimo de tres caracteres;
- `cursor` opaco en base64url;
- `limite` entre 1 y 500, con valor predeterminado contractual 100. La pantalla solicita 500 por lote.

La consulta filtra por rango inclusivo, busca sin distinguir mayúsculas en referencia y descripción, ordena por fecha e ID descendentes y devuelve `siguienteCursor`, `totalAproximado` y `consolidacionEnCurso`.

La pantalla Movimientos obtiene primero 500 filas y solicita el siguiente cursor al acercarse al final de la región desplazable, con un intervalo mínimo de 125 ms entre lotes (máximo de 8 solicitudes/s). No presenta controles de paginación. La tabla virtualiza el DOM: conserva únicamente las filas visibles y un margen, mientras el store anexa los lotes ya descargados. Al recorrer la lista se pueden cargar los 50.000 registros.

La búsqueda por referencia o descripción exige tres caracteres y espera 350 ms desde la última tecla. RxJS `switchMap` cancela la consulta anterior en cuanto cambia el término; no se reintenta automáticamente un `429`. Se muestra el total contractual como aproximado y se explica cuántas filas se han cargado; el contador se actualiza con la consulta activa.

El escenario `fallo-transitorio` falla únicamente el primer GET realizado bajo ese escenario. Las solicitudes normales anteriores no contaminan ese control.

### POST beneficiarios

Cabeceras obligatorias:

- `X-CSRF-Token`, con coincidencia exacta;
- `Idempotency-Key`, con formato UUID v4.

El cuerpo se recibe como `unknown`, ignora propiedades adicionales y acumula errores para estos ocho campos:

- `tipoDocumento`: `NIT`, `CC`, `CE` o `PPT`;
- `numeroDocumento`: de 5 a 15 dígitos;
- `nombre`: de 3 a 60 caracteres Unicode, con letras, números, espacios, `.`, `&` y `-`;
- `codigoBanco`: uno de los 12 códigos del catálogo de §4.1;
- `tipoCuenta`: permitido por la entidad del catálogo;
- `numeroCuenta`: de 6 a 17 dígitos; para `DEPOSITO_ELECTRONICO`, exactamente 10 dígitos y primero `3`;
- `correoNotificacion`: formato razonable, con `@`, dominio y sin espacios;
- `claveDinamica`: exactamente 6 dígitos.

Los errores de entrada responden `400 VALIDACION` con elementos `{campo, mensaje}`.

#### Idempotencia

Una clave UUID v4 conserva durante 24 horas la primera respuesta producida después de validar CSRF y el formato de la clave. El replay reproduce estado y cuerpo sin repetir la inscripción ni consumir otro intento de clave dinámica. Se guardan `400`, `409`, `422`, `423` y `201`; no se guardan `401`, `403` ni `429`. Todo replay `2xx` renueva la sesión y recibe una cabecera de vencimiento calculada para la nueva petición.

A las 24 horas exactas la entrada expira y la solicitud se procesa de nuevo. Por ejemplo, un `201` expirado puede convertirse en `409` porque la cuenta ya quedó inscrita.

#### Clave dinámica simulada

La clave válida exportada por el mock es:

```text
123456
```

Es un **DATO SIMULADO**, no un secreto real. Para claves incorrectas de seis dígitos:

- primer fallo: `422 CLAVE_DINAMICA_INVALIDA`, `intentosRestantes: 2`;
- segundo fallo: `422 CLAVE_DINAMICA_INVALIDA`, `intentosRestantes: 1`;
- tercer fallo: `423 TOKEN_BLOQUEADO`;
- intentos posteriores: `423 TOKEN_BLOQUEADO`, incluso con la clave correcta.

Una validación correcta antes del bloqueo reinicia el contador de fallos, que es el comportamiento adoptado para intentos consecutivos.

#### Duplicados e IDs

Un duplicado se define exclusivamente por `codigoBanco|tipoCuenta|numeroCuenta`.

El estado inicial siembra esta cuenta válida para representar literalmente el ejemplo contractual:

```text
BEN-70311 | banco 0101 | AHORROS | cuenta 9876543210
```

Una inscripción de esa cuenta devuelve `409 BENEFICIARIO_EXISTENTE` con `BEN-70311`. La primera cuenta nueva recibe `BEN-77120`; las siguientes reciben `BEN-77121`, `BEN-77122`, etc. Una alta exitosa queda `PENDIENTE_ACTIVACION` y `activoDesde` es el instante de la solicitud más 30 minutos, en ISO 8601 con zona `-05:00`.

## Formulario de inscripción

La ruta `/beneficiarios/nuevo` muestra el formulario con catálogo de bancos, tipos de cuenta dependientes, validación de los campos del contrato y confirmación del número de cuenta. La clave dinámica se solicita al final para que el tesorero pueda dejar el formulario mientras busca su token.

Al enviar, el adaptador renueva primero la sesión y guarda el CSRF rotado solo en memoria antes de ejecutar el POST. Si la sesión venció, se redirige al portal para autenticarse otra vez. Los datos no se escriben en `localStorage`, `sessionStorage` ni IndexedDB; se limpian después de un éxito o al destruir la pantalla.

El envío genera un UUID v4. Un doble clic se ignora mientras hay una petición activa. Ante una respuesta de red incierta, los campos quedan bloqueados y un reintento conserva el payload exacto y la misma clave idempotente. Las respuestas definitivas de clave inválida permiten corregir la clave dinámica e iniciar una solicitud con otro UUID.

## Escenarios

Se activan con `?escenario=<nombre>`. Un valor ausente o desconocido equivale a `normal`.

| Escenario | Comportamiento |
|---|---|
| `normal` | Respuesta normal. |
| `carga` | GET movimientos espera 8 s antes de entregar los datos. |
| `vacio` | GET devuelve una página sin movimientos. |
| `consolidacion` | GET excluye el 19 de noviembre e informa cierre en curso. |
| `parametro-invalido` | GET responde `400 PARAMETRO_INVALIDO`. |
| `sesion-vencida` | Cualquiera de los tres endpoints responde `401 SESION_VENCIDA`. |
| `sin-permiso` | GET responde `403 SIN_PERMISO_CUENTA`. |
| `limite` | Cualquiera de los tres endpoints responde `429`, con `Retry-After: 3`. |
| `no-disponible` | GET responde `503 SERVICIO_NO_DISPONIBLE`. |
| `fallo-transitorio` | El primer GET bajo el escenario responde `503`; el siguiente funciona. |

Ejemplo: `http://localhost:4200/?escenario=vacio`.

## Parte 3: rendimiento y búsqueda

- La carga inicial es un único lote de 500; no se descarga una respuesta de 50.000 elementos de una vez.
- El desplazamiento carga cursores automáticamente y respeta el máximo de 500 por petición.
- La virtualización limita el número de filas en el DOM independientemente del número de movimientos descargados.
- El debounce evita una petición por tecla y `switchMap` evita que respuestas tardías reemplacen la búsqueda más reciente.
- Al recibir `429`, se respeta `Retry-After`, se bloquean nuevas solicitudes automáticas y se ofrece un reintento manual cuando termina la espera.
- El contador indica coincidencias aproximadas y la lista indica cuántas filas se han cargado hasta terminar el cursor.

El análisis del incidente está en [INCIDENTE.md](./INCIDENTE.md), el registro de riesgos en [RIESGOS.md](./RIESGOS.md) y la guía para la siguiente pantalla en [GUIA-EXTENSION.md](./GUIA-EXTENSION.md).

## Estados de la pantalla

La pantalla comunica qué ocurre, el conteo y la acción disponible:

- carga: pide esperar, indica que la consulta no terminó y que aún no hay datos;
- éxito con más cursores: indica cuántas filas se cargaron y que el desplazamiento carga el resto;
- éxito completo: confirma que se agotó el cursor y ofrece `Volver a consultar`;
- vacío: confirma que la consulta terminó sin resultados y ofrece `Volver a consultar`;
- consolidación: advierte que la lista puede estar incompleta, pide volver después de las 00:30 y ofrece la acción;
- error: conserva las acciones específicas de volver al portal, esperar, contactar o reintentar;
- error al cargar otro lote: conserva las filas disponibles, respeta `Retry-After` y permite reintentar.

`Volver a consultar` ejecuta `MovimientosStore.reintentar()` con los filtros actuales. La carga incremental no tiene botón de paginación; solo se ofrece un botón de recuperación si falla la petición de un lote.

## Generación de movimientos

- Semilla fija `20261120` con PRNG `mulberry32`.
- 50.000 movimientos entre el 1 y el 20 de noviembre de 2026.
- Composición exacta: 42.500 créditos aplicados, 7.000 débitos aplicados y 500 reversados.
- El día 15 contiene 4.000 movimientos.
- Los cinco movimientos de muestra conservan sus saldos `saldoPosterior` literales. Los montos de movimientos generados se concilian de forma determinista dentro de los rangos permitidos; el saldo se calcula con `BigInt`, sin convertir montos a `Number`.
- El generador se carga con `import()` en la primera solicitud GET de movimientos.

## Arquitectura

Arquitectura hexagonal por feature, con Angular en los adaptadores y funciones sin Angular para el mock:

```text
src/app/
  api-contracts/                    DTO del contrato
  core/config/, core/csrf/, core/session/ configuración, token CSRF y redirección de sesión
  features/beneficiarios/
    domain/                         catálogo y validadores sin Angular
    application/                    caso de uso y puerto de salida
    adaptadores/entrada/ui/         formulario accesible, cargado bajo demanda
    adaptadores/salida/http/        renovación de sesión, CSRF e idempotencia
  features/movimientos/
    domain/                         tipos y errores de dominio
    application/                    caso de uso y puerto de salida
    adaptadores/entrada/ui/         página, store y componentes
    adaptadores/salida/http/        gateway, mapper y errores HTTP
  mock-api/
    estado-simulacion.ts            estado por interceptor y operaciones
    enrutador.ts                    reconocimiento y políticas comunes
    handlers/                       lógica de los tres endpoints
    generador/                      datos deterministas
test/
  app/                              suites separadas; replica el árbol de src/app/
  fixtures/                         helpers compartidos por las pruebas
```

Las pruebas importan producción mediante `@app/*` y los helpers de `test/fixtures/` mediante `@testing/*`; todo el código de prueba queda fuera de `src/`.

TypeScript usa `strict: true`. El código no usa `any`, almacenamiento persistente del navegador, `innerHTML` ni `eval`. No se añadieron dependencias de ejecución; `axe-core` es una dependencia de desarrollo para la revisión automática de accesibilidad en pruebas.

## Limitaciones vigentes

- La pantalla Movimientos usa un rango fijo del 1 al 20 de noviembre de 2026. La búsqueda y virtualización están implementadas; el mock no representa la latencia ni la variabilidad de una API real.
- `saldoPosterior` forma parte del modelo, pero no se muestra en la tabla.
- El mock no ejercita red, TLS, cabeceras de un servidor real ni una cookie `HttpOnly` real.
- Falta comprobar los umbrales de 2 s, INP ≤ 200 ms y memoria < 300 MB en un portátil de referencia. El DOM virtualizado se prueba con 50.000 filas; esto no sustituye una medición en hardware real.
- axe se ejecuta en jsdom con `color-contrast` desactivado porque jsdom no implementa canvas; el contraste está documentado en `src/styles.css`. Faltan pruebas manuales con lectores de pantalla y en Chrome, Edge y Firefox.

## Verificación final

| Comprobación | Resultado |
|---|---|
| `npm test` | Código 0: 34 archivos y 296 pruebas. Incluye revisión automática axe de WCAG 2.1/2.2 A-AA, debounce, cancelación, cursores y virtualización. |
| `npm run build` | Código 0. Advertencia: el paquete inicial sin comprimir supera por 17,86 kB el warning interno de 260 kB. |
| Paquete inicial | JavaScript principal: 270,21 kB sin comprimir; transferencia inicial estimada total: 75,38 kB. Inscripción diferida: 14,13 kB estimados. |
| Rendimiento local en navegador | `npm start`, Chromium compartido, 1280×800: primera vista/lote en 1.379 ms; 50.000 filas cargadas en 13.575 ms al forzar el desplazamiento; heap Chrome 71 MB; 17 filas de datos y 281 nodos DOM; no se registraron tareas largas. La prueba no equivale al portátil objetivo de 4 núcleos/8 GB. |
| Búsqueda en navegador | `RC-448120`: 1 coincidencia correcta; 932 ms hasta ver el resultado, incluido debounce de 350 ms. No es una medición de INP. |
| 50.000 filas | Prueba automatizada: el componente crea 50.000 movimientos y conserva 24 filas visibles en el DOM inicial; al desplazarse, la ventana sigue acotada. |
| Dependencias | Sin cambios. |
| Persistencia del navegador | Ninguna. |
| TypeScript | Estricto, sin `any`. |

El presupuesto Angular sigue en 260 kB para advertencia y 300 kB para error sobre el tamaño inicial sin comprimir. La estimación de transferencia (75,38 kB) queda bajo el requisito de 200 kB comprimidos; el límite no se ha verificado con un perfil de compresión de producción independiente.
