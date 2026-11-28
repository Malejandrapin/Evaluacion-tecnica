Inicio: 18:51 · Fin de la Parte 1: 19:31 · Fin: 20:59

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | El enunciado permite una solución frontend con API simulada y no exige un backend real. | El README describe un interceptor que implementa los endpoints dentro del navegador y el proyecto no contiene servidor. | Habría que sustituir el mock por servicios HTTP reales, mover persistencia y seguridad al servidor y actualizar las pruebas. |
| S-02 | Los datos simulados pueden convivir únicamente en memoria durante la sesión de la página. | La lista de requisitos no pide persistir beneficiarios ni sesiones entre recargas; además, evita afirmar una seguridad que el navegador no puede ofrecer. | Añadiríamos persistencia real y acordaríamos la política de cifrado, caducidad y limpieza. |
| S-03 | Angular 22 estaba disponible y era la tecnología esperada por el proyecto generado. | Ya estaba configurado en `package.json` y el reto solicita una aplicación Angular. | Actualizar o migraríamos el proyecto a la versión que imponga el evaluador, verificando APIs y pruebas. |
| S-04 | La cuenta activa es `CC-0001-4471` y el rango visible es del 1 al 20 de noviembre de 2026. | Es el dato indicado en el README y coincide con los valores por defecto de la consulta. | Cambiaríamos la configuración inicial y añadiríamos selección de cuenta/rango si el enunciado lo exigiera. |
| S-05 | “200 kB” del paquete se interpreta como JavaScript inicial transferido y no como el tamaño de todos los recursos sin comprimir. | El build produce 71,67 kB de JavaScript inicial estimados transferidos, aunque el total inicial sin comprimir es 268,85 kB y supera el warning de 260 kB. | Ajustaríamos visualización, caché o carga diferida hasta cumplir la métrica exacta que evaluara el reto. |
| S-06 | El escenario se activa mediante `?escenario=<nombre>` y no requiere una pantalla administrativa. | Es la forma documentada en el README y permite probar casos sin ampliar la interfaz. | Crearíamos una UI de selección o una fuente de configuración externa según el contrato acordado. |
| S-07 | Las fechas del mock se controlan con el reloj de la máquina durante las pruebas, pero se pueden interceptar con `Date` falso. | Permite probar vencimiento e idempotencia sin esperas reales de horas. | Usaríamos un reloj inyectado o pruebas temporales coordinadas con el entorno. |
| S-08 | La URL del portal para reautenticación es `/`, porque el reto no proporciona una URL de producción. | El cliente requiere una navegación completa al detectar `401 SESION_VENCIDA`; el valor actual es un placeholder local. | Configuraríamos la URL oficial por ambiente sin almacenar ni transportar credenciales desde la SPA. |

## Decisiones

### D-01 Elegir Angular como tecnología base
- **Tema:** stack
- **Contexto:** El proyecto debía mostrar movimientos en una interfaz web y ya tenía una base Angular.
- **Alternativas consideradas:**
  - Angular: integración directa con el proyecto, DI, Router, HttpClient y Signals; exige conocer su estructura de módulos/componentes.
  - React: podría ser más ligero y flexible, pero habría que migrar toda la base y configurar enrutamiento y HTTP de otra forma.
  - Vue: también permitiría construir rápido, pero no estaba presente en el proyecto y cambiaría las convenciones de la evaluación.
- **Decisión:** Mantener Angular 22 y no introducir otro framework.
- **Por qué:** Evita una migración innecesaria y usa Angular Router, HttpClient e interceptores disponibles en el stack existente.
- **Consecuencias y trade-offs:** Gano coherencia y una base compilable; acepto más configuración y un paquete mayor que una solución mínima sin framework.
- **Dónde se ve:** [package.json](./package.json), [angular.json](./angular.json) y [src/app/app.config.ts](./src/app/app.config.ts).

### D-02 Organizar el frontend con arquitectura hexagonal por feature
- **Tema:** arquitectura
- **Contexto:** La pantalla necesita consultar un gateway HTTP, pero las reglas de dominio y presentación deberían poder cambiar sin acoplarse a una implementación concreta.
- **Alternativas consideradas:**
  - Componentes y servicios planos: más simples, pero mezclarían HTTP, normalización y estado en pocos archivos.
  - Arquitectura por capas global: separaría responsabilidades, pero no encajaría tan naturalmente con una sola feature reutilizable.
  - Hexagonal por feature: mantiene dominio, aplicación y adaptadores separados con puertos explícitos.
- **Decisión:** Adoptar hexagonal dentro de `features/movimientos`, con dominio, aplicación y adaptadores de entrada/salida.
- **Por qué:** Permite cambiar la implementación del gateway sin alterar el caso de uso y hace visibles las responsabilidades en la sustentación.
- **Consecuencias y trade-offs:** Hay más archivos y interfaces; a cambio se reduce el acoplamiento y es más fácil probar mapeos y errores.
- **Dónde se ve:** [src/app/features/movimientos/](./src/app/features/movimientos/) y [src/app/features/movimientos/application/puertos/salida/movimientos.gateway.ts](./src/app/features/movimientos/application/puertos/salida/movimientos.gateway.ts).

### D-03 Usar un `HttpInterceptor` como API simulada
- **Tema:** arquitectura
- **Contexto:** Los tres endpoints deben funcionar sin backend disponible y deben integrarse con el flujo HTTP normal de Angular.
- **Alternativas consideradas:**
  - Servidor Node adicional: permitiría una API más real, pero añadiría proceso, proxy y dependencias fuera del alcance.
  - `fetch` o mocks en cada servicio: serían más fáciles al inicio, pero no ejercitarían cabeceras ni HttpClient de forma uniforme.
  - Interceptor Angular único: intercepta las rutas de la app y entrega `HttpResponse`, `HttpErrorResponse` o respuestas no reconocidas.
- **Decisión:** Implementar el mock dentro de `HttpInterceptor` y registrar con `provideHttpClient(withInterceptors())`.
- **Por qué:** Reproduce el contrato en el mismo navegador y mantiene los adaptadores HTTP sin código especial de prueba en producción.
- **Consecuencias y trade-offs:** Gano cero procesos externos y reinicio simple; pierdo realismo de red, TLS, cookies reales y procesos separados.
- **Dónde se ve:** [src/app/mock-api/mock-api.interceptor.ts](./src/app/mock-api/mock-api.interceptor.ts) y [src/app/app.config.ts](./src/app/app.config.ts).

### D-04 Mantener el estado del mock únicamente en memoria
- **Tema:** datos
- **Contexto:** Debía simular sesión, CSRF, beneficiarios, idempotencia y límites sin un servidor.
- **Alternativas consideradas:**
  - `localStorage` o `sessionStorage`: sobreviviría recargas, pero no representaría correctamente una sesión real y sería vulnerable a manipulación desde JavaScript.
  - IndexedDB: persistiría más datos, pero añade complejidad innecesaria al reto.
  - Estado en memoria del interceptor: corresponde a una sesión de instancia y se pierde al recargar.
- **Decisión:** Crear una instancia de `EstadoSimulacion` por interceptor y no usar almacenamiento persistente del navegador.
- **Por qué:** Es fiel a un mock frontend y evita prometer persistencia o seguridad que no puede garantizar el navegador.
- **Consecuencias y trade-offs:** Gano simplicidad y reset predecible; acepto que cerrar o recargar la página pierda todo el estado.
- **Dónde se ve:** [src/app/mock-api/estado-simulacion.ts](./src/app/mock-api/estado-simulacion.ts).

### D-05 Modelar sesión y renovación con vencimiento fijo de cinco minutos
- **Tema:** seguridad
- **Contexto:** El contrato requiere detectar sesión vencida y renovar la sesión ante respuestas exitosas.
- **Alternativas consideradas:**
  - Sin vencimiento: simplificaría el mock, pero no cumpliría `SESION_VENCIDA`.
  - Temporizador automático: sería cercano a una sesión real, pero podría depender de inactividad y hacer pruebas menos deterministas.
  - Vencimiento absoluto renovado en cada `2xx`: permite comprobar un instante y es fácil de inyectar en pruebas.
- **Decisión:** Inicializar `sesionVenceEnMs` a cinco minutos y renovarlo a cinco minutos desde cada respuesta exitosa procesada.
- **Por qué:** Implementa literalmente la vigencia definida en el README y permite que todos los handlers compartan la misma política.
- **Consecuencias y trade-offs:** Gano comportamiento uniforme y reproducible; pierdo el modelo real de inactividad y cookies `HttpOnly`.
- **Dónde se ve:** [src/app/mock-api/estado-simulacion.ts](./src/app/mock-api/estado-simulacion.ts) y [src/app/mock-api/enrutador.ts](./src/app/mock-api/enrutador.ts).

### D-06 Mantener el CSRF inicial en el meta y validar coincidencia exacta
- **Tema:** seguridad
- **Contexto:** Beneficiarios exige `X-CSRF-Token`; renovar sesión usa compatibilidad contractual y también puede rechazar tokens incorrectos.
- **Alternativas consideradas:**
  - CSRF aleatorio invisible al cliente: no sería verificable en una aplicación que debe leer el token desde el mock.
  - Validación de similitud o normalización: podría aceptar tokens incorrectos.
  - Coincidencia exacta contra el token vigente inicial o rotado.
- **Decisión:** Exportar el token inicial al `<meta name="csrf-token">` y exigir igualdad exacta.
- **Por qué:** Permite que el cliente lea el dato simulado y que las pruebas reproduzcan tanto éxito como `403 CSRF_INVALIDO`.
- **Consecuencias y trade-offs:** Gano trazabilidad y pruebas simples; acepto que un meta en el HTML no es protección real de producción.
- **Dónde se ve:** [src/index.html](./src/index.html), [src/app/core/csrf/](./src/app/core/csrf/) y [src/app/mock-api/estado-simulacion.ts](./src/app/mock-api/estado-simulacion.ts).

### D-07 Aplicar una ventana móvil común de 10 solicitudes por segundo
- **Tema:** rendimiento
- **Contexto:** Los tres endpoints comparten un límite y una undécima solicitud dentro de la ventana debe ser rechazada.
- **Alternativas consideradas:**
  - Contador fijo por minuto: sería simple, pero puede permitir ráfagas al cambiar de ventana.
  - Una cola o temporizador por endpoint: aislaría endpoints, pero no cumpliría el límite común.
  - Array de marcas dentro de una ventana móvil de un segundo.
- **Decisión:** Registrar solo solicitudes admitidas y filtrar marcas mayores a `ahora - 1000 ms`.
- **Por qué:** Impide que las respuestas `429` consuman el límite y calcula `Retry-After` desde la marca más antigua.
- **Consecuencias y trade-offs:** Gano precisión contractual y estado acotado; acepto limpiar y recalcular el array en cada solicitud.
- **Dónde se ve:** [src/app/mock-api/estado-simulacion.ts](./src/app/mock-api/estado-simulacion.ts) y [src/app/mock-api/enrutador.ts](./src/app/mock-api/enrutador.ts).

### D-08 Implementar idempotencia de beneficiarios por clave UUID v4 durante 24 horas
- **Tema:** datos
- **Contexto:** El POST debe repetir exactamente la primera respuesta sin duplicar la inscripción o consumir intentos.
- **Alternativas consideradas:**
  - Sin caché: permitiría que reintentos creen duplicados o consumieran otro intento.
  - Persistencia indefinida: evitaría más duplicados, pero crearía memoria y estado nunca limpiado.
  - Registro en memoria con timestamp y expiración a las 24 horas.
- **Decisión:** Guardar únicamente respuestas elegibles `400`, `409`, `422`, `423` y `201`; ignorar `401`, `403` y `429`.
- **Por qué:** Respeta el contrato y evita almacenar errores que dependen de autenticación o protección contra abuso.
- **Consecuencias y trade-offs:** Gano control de reintentos y aislamiento en memoria; pierdo idempotencia real después de recargar y tras 24 horas.
- **Dónde se ve:** [src/app/mock-api/estado-simulacion.ts](./src/app/mock-api/estado-simulacion.ts) y [src/app/mock-api/handlers/beneficiarios.handler.ts](./src/app/mock-api/handlers/beneficiarios.handler.ts).

### D-09 Definir duplicados por banco, tipo y número de cuenta
- **Tema:** datos
- **Contexto:** Debía rechazar una segunda inscripción sin confundirlo con documentos o beneficiarios con otro dato.
- **Alternativas consideradas:**
  - Documento del titular: podría marcar cuentas distintas del mismo titular como duplicadas.
  - Objeto completo: forzaría coincidencia de nombre/correo y no reflejaría una cuenta idéntica.
  - Clave compuesta `codigoBanco|tipoCuenta|numeroCuenta`.
- **Decisión:** Usar la clave compuesta como identidad de duplicado y sembrar `BEN-70311` para la cuenta contractual.
- **Por qué:** Es el criterio literal acordado y permite generar IDs nuevos sin ambigüedad.
- **Consecuencias y trade-offs:** Gano un resultado determinista y fácil de verificar; acepto que cambios de nombre o correo no crean otra cuenta.
- **Dónde se ve:** [src/app/mock-api/estado-simulacion.ts](./src/app/mock-api/estado-simulacion.ts) y [src/app/mock-api/handlers/beneficiarios.handler.ts](./src/app/mock-api/handlers/beneficiarios.handler.ts).

### D-10 Controlar la clave dinámica con tres intentos consecutivos
- **Tema:** seguridad
- **Contexto:** Claves incorrectas deben mostrar intentos restantes y bloquear en el tercer fallo.
- **Alternativas consideradas:**
  - Bloqueo inmediato: más simple, pero no muestra `2` ni `1`.
  - Límite global acumulado sin reinicio: bloquearía después de fallos históricos aunque aparecieran aciertos.
  - Contador consecutivo que reinicia al validar correctamente.
- **Decisión:** Usar tres fallos consecutivos, reiniciar en clave válida y bloquear incluso si el cliente luego envía otra clave válida.
- **Por qué:** Es el comportamiento documentado en el README y facilita distinguir intentos restantes.
- **Consecuencias y trade-offs:** Gano una simulación clara de protección; acepto que no reproduce bloqueo temporal ni persistencia en servidor.
- **Dónde se ve:** [src/app/mock-api/estado-simulacion.ts](./src/app/mock-api/estado-simulacion.ts).

### D-11 Generar los movimientos con PRNG determinista y semilla fija
- **Tema:** datos
- **Contexto:** Debían existir 50.000 movimientos, composición exacta y cinco movimientos de muestra con sus saldos.
- **Alternativas consideradas:**
  - Datos escritos a mano: no llegan a 50.000 y serían difíciles de conservar.
  - `Math.random`: produciría resultados diferentes en cada carga y haría frágiles las pruebas.
  - `mulberry32` con semilla `20261120`.
- **Decisión:** Construir 50.000 movimientos deterministas y memorizar el resultado generado una sola vez.
- **Por qué:** Permite repetir escenarios y comprobar cantidades, rangos y saldos sin escribir una base simulada grande.
- **Consecuencias y trade-offs:** Gano reproducibilidad y memoria controlada; acepto que la distribución dependa de una implementación PRNG propia.
- **Dónde se ve:** [src/app/mock-api/generador/prng.ts](./src/app/mock-api/generador/prng.ts) y [src/app/mock-api/generador/generar-movimientos.ts](./src/app/mock-api/generador/generar-movimientos.ts).

### D-12 Cargar el generador con `import()` únicamente al primer GET
- **Tema:** rendimiento
- **Contexto:** El paquete inicial no debía pagarse con el costo de generar 50.000 movimientos si el usuario no consulta movimientos.
- **Alternativas consideradas:**
  - Importación estática: simplifica el código, pero carga el generador y dependencias al iniciar la app.
  - Generar al crear el interceptor: consumería CPU aunque el usuario vaya a otro escenario.
  - Import dinámico memorizado al primer GET que necesita datos.
- **Decisión:** Usar una promesa diferida compartida en `obtenerMovimientos()`.
- **Por qué:** Cumple carga diferida, reutiliza el resultado y evita generar datos para POST o para rutas no reconocidas.
- **Consecuencias y trade-offs:** Gano menor trabajo inicial y generación única; acepto un pequeño costo asincrónico en la primera consulta.
- **Dónde se ve:** [src/app/mock-api/movimientos-repositorio.ts](./src/app/mock-api/movimientos-repositorio.ts).

### D-13 Usar `BigInt` para calcular centavos y saldos
- **Tema:** datos
- **Contexto:** Los montos financieros debían conciliar los saldos sin perder precisión.
- **Alternativas consideradas:**
  - `Number` en pesos: podría introducir errores de punto flotante.
  - Librería decimal externa: sería robusta, pero no estaba instalada y el reto no la exigía.
  - Representación interna en centavos como `bigint`.
- **Decisión:** Convertir montos a texto y luego a centavos `bigint`, y calcular impacto de crédito/débito con enteros grandes.
- **Por qué:** Evita conversiones a número y permite aplicar correcciones deterministas hasta alcanzar los saldos ancla.
- **Consecuencias y trade-offs:** Gano precisión exacta; acepto que `BigInt` no puede convertirse directamente a JSON y que el código de presentación debe mapearlo.
- **Dónde se ve:** [src/app/mock-api/generador/centavos.ts](./src/app/mock-api/generador/centavos.ts) y [src/app/mock-api/generador/generar-movimientos.ts](./src/app/mock-api/generador/generar-movimientos.ts).

### D-14 Paginar con cursor opaco base64url
- **Tema:** patrón
- **Contexto:** El GET debe aceptar cursor, validar límites y evitar exponer índices internos sin un formato acordado.
- **Alternativas consideradas:**
  - Offset numérico simple: sería legible, pero no sería opaco ante el cliente.
  - IDs firmados: añadirían complejidad criptográfica y estado en el mock.
  - Base64url de `{"p": N}` sin relleno.
- **Decisión:** Codificar el número de página dentro de un cursor opaco y normalizar cursor inválido a la primera página.
- **Por qué:** Satisface el formato base64url y permite avanzar páginas sin una tabla real de claves.
- **Consecuencias y trade-offs:** Gano compatibilidad con el contrato y un algoritmo compacto; sacrifico una versión no manipulable como ocurriría con cursors firmados.
- **Dónde se ve:** [src/app/mock-api/movimientos-repositorio.ts](./src/app/mock-api/movimientos-repositorio.ts).

### D-15 Filtrar rango inclusivo, texto insensible a mayúsculas y orden descendente
- **Tema:** datos
- **Contexto:** El repositorio debía devolver coincidencias consistentes y ordenar por fecha e ID.
- **Alternativas consideradas:**
  - Filtrado con expresiones regulares: podría lanzar errores con texto especial.
  - Comparación exacta: no cumpliría la búsqueda sin distinguir mayúsculas.
  - Comparar fechas como texto ISO, buscar con `toLowerCase()` en referencia/descripción y ordenar fecha e ID descendentes.
- **Decisión:** Implementar el filtro puro sobre los movimientos ya generados.
- **Por qué:** Las fechas ISO tienen orden lexicográfico válido en el rango; `toLowerCase()` no modifica los datos originales.
- **Consecuencias y trade-offs:** Gano una implementación sencilla y predecible; no se optimiza con índices y 50.000 registros se recorren en memoria.
- **Dónde se ve:** [src/app/mock-api/movimientos-repositorio.ts](./src/app/mock-api/movimientos-repositorio.ts).

### D-16 Representar estados UI con uniones discriminadas y `Signals`
- **Tema:** diseño
- **Contexto:** La pantalla debe distinguir carga, vacío, consolidación, éxito paginado y errores específicos.
- **Alternativas consideradas:**
  - Varias banderas booleanas: permiten combinaciones inválidas y lógica difícil de mantener.
  - RxJS directamente en la plantilla: añade suscripciones y transformación visual.
  - `Signal<EstadoConsulta>` y store con sujeto para consultar/reintentar.
- **Decisión:** Usar un `MovimientosStore` provisto por componente, basado en `signal` y una unión `tipo` discriminada.
- **Por qué:** Evita estados simultáneamente contradictorios y permite `ChangeDetectionStrategy.OnPush`.
- **Consecuencias y trade-offs:** Gano actualizaciones reactivas simples; acepto que el store sea específico de una pantalla y tenga temporizador propio.
- **Dónde se ve:** [src/app/features/movimientos/adaptadores/entrada/ui/movimientos.store.ts](./src/app/features/movimientos/adaptadores/entrada/ui/movimientos.store.ts) y [src/app/features/movimientos/adaptadores/entrada/ui/movimientos.page.ts](./src/app/features/movimientos/adaptadores/entrada/ui/movimientos.page.ts).

### D-17 Mantener el rango fijo del 1 al 20 de noviembre en esta parte
- **Tema:** diseño
- **Contexto:** El enunciado muestra una vista inicial y el mock tiene exactamente el rango disponible.
- **Alternativas consideradas:**
  - Selector de fechas completo: ampliaría alcance y exigiría validar rangos desde la UI.
  - Carga automática sin rango visible: sería menos clara para el usuario.
  - Constante visible con consulta fija y primera página.
- **Decisión:** Consultar automáticamente `1 al 20 de noviembre de 2026`, mostrar el texto y no implementar búsqueda ni paginación visible.
- **Por qué:** Es suficiente para el alcance requerido y evita inventar controles no indicados en el reto.
- **Consecuencias y trade-offs:** Gano entrega centrada en la vista principal; dejo fuera filtros y carga progresiva.
- **Dónde se ve:** [src/app/features/movimientos/adaptadores/entrada/ui/movimientos.page.ts](./src/app/features/movimientos/adaptadores/entrada/ui/movimientos.page.ts) y [src/app/features/movimientos/application/consulta.ts](./src/app/features/movimientos/application/consulta.ts).

### D-18 Activar errores reproducibles mediante `?escenario=`
- **Tema:** pruebas
- **Contexto:** La UI y el API debían soportar carga, vacío, consolidación, sesión vencida, límite y varios errores.
- **Alternativas consideradas:**
  - Controles ocultos o variables globales: serían menos reproducibles desde una URL.
  - Configuración externa: requeriría servicio adicional sin beneficio en esta demo.
  - Escenario leído de la query y normalizado a `normal` si falta o no se reconoce.
- **Decisión:** Leer el parámetro una vez por petición en el enrutador y mantener el catálogo de escenarios en una función separada.
- **Por qué:** Permite cambiar el resultado sin modificar código ni añadir una pantalla.
- **Consecuencias y trade-offs:** Gano facilidad de demostración y pruebas; acepto que el parámetro puede verse como API interna del mock.
- **Dónde se ve:** [src/app/mock-api/escenarios.ts](./src/app/mock-api/escenarios.ts) y [src/app/mock-api/enrutador.ts](./src/app/mock-api/enrutador.ts).

### D-19 Separar las pruebas de `src` bajo `test/app`
- **Tema:** pruebas
- **Contexto:** Angular debe encontrar las suites sin mezclar código de prueba con el bundle de aplicación.
- **Alternativas consideradas:**
  - `*.spec.ts` junto al código: puede ser tradicional, pero ensucia el árbol de producción y requiere incluirlos en compilaciones.
  - Ubicación totalmente independiente: podría romper convenciones Angular.
  - `test/app` replicando el árbol de `src/app`, con alias `@testing/*`.
- **Decisión:** Mantener las pruebas en `test/app` y configurar Vitest/JSDOM en Angular.
- **Por qué:** La estructura queda fácil de navegar y el paquete no incluye los archivos de prueba.
- **Consecuencias y trade-offs:** Gano separación y correspondencia visual; acepto rutas de importación relativas más largas y un nuevo alias.
- **Dónde se ve:** [angular.json](./angular.json), [tsconfig.spec.json](./tsconfig.spec.json), [test/app/](./test/app/) y [test/fixtures/](./test/fixtures/).

### D-20 Usar TypeScript estricto y evitar `any`
- **Tema:** seguridad
- **Contexto:** Los DTOs, respuestas HTTP y datos desconocidos deben validarse sin ocultar errores con tipos generales.
- **Alternativas consideradas:**
  - `any`: reduce errores de compilación en el momento, pero elimina protección ante respuestas y JSON inválidos.
  - DTOs débiles o `unknown` sin validación: no detectan entradas malformadas.
  - `strict: true`, `unknown` para JSON y validadores explícitos.
- **Decisión:** Mantener el modo estricto y no usar `any`; convertir con type guards o funciones específicas.
- **Por qué:** Permite detectar errores de contrato en compilación y evita confiar en propiedades que pudieron venir como entrada externa.
- **Consecuencias y trade-offs:** Gano seguridad de tipos y errores tempranos; escribo más conversiones y validaciones.
- **Dónde se ve:** [tsconfig.json](./tsconfig.json), [src/app/api-contracts/](./src/app/api-contracts/) y [src/app/features/movimientos/domain/](./src/app/features/movimientos/domain/).

### D-21 No añadir librerías externas salvo las ya exigidas por Angular
- **Tema:** proceso
- **Contexto:** Había que entregar una solución funcional sin aumentar innecesariamente el paquete ni la superficie de mantenimiento.
- **Alternativas consideradas:**
  - Librería UI: podría acelerar tablas y alertas, pero exigiría estilos y dependencias adicionales.
  - Librería decimal o estado: resolvería problemas generales, pero duplicaría capacidades disponibles con `bigint` y Signals.
  - Implementación con APIs y paquetes existentes.
- **Decisión:** No añadir dependencias de UI, estado, decimal ni utilidades adicionales.
- **Por qué:** Reducía riesgo de incompatibilidad, peso y deuda de auditoría; las necesidades ya estaban cubiertas por Angular, RxJS, TypeScript y Vitest.
- **Consecuencias y trade-offs:** Gano un control simple del paquete y menos actualizaciones; debo implementar manualmente validación, estado y componentes.
- **Dónde se ve:** [package.json](./package.json) y el árbol de [src/app/shared/](./src/app/shared/).

### D-22 No configurar lint automático en esta entrega
- **Tema:** proceso
- **Contexto:** El proyecto no tenía un comando de lint y el tiempo debía priorizar funcionalidad y pruebas.
- **Alternativas consideradas:**
  - ESLint: añade configuración, reglas y dependencias que no estaban presentes.
  - Prettier solo: puede ordenar formato, pero no detecta errores de lógica.
  - Sin lint, usando build, TypeScript estricto y Vitest como verificaciones principales.
- **Decisión:** Dejar lint fuera y no cambiar las dependencias del proyecto.
- **Por qué:** El README confirma que no había lint configurado y la entrega ya podía compilar y ejecutarse con 290 pruebas.
- **Consecuencias y trade-offs:** Gano rapidez y un diff limpio; acepto menos revisión automática de convenciones.
- **Dónde se ve:** [package.json](./package.json), scripts `build` y `test`.

### D-23 Documentar errores HTTP y respuestas contractuales
- **Tema:** patrón
- **Contexto:** La UI debe mostrar acciones concretas ante sesión vencida, falta de permiso, límite, consolidación y otros casos.
- **Alternativas consideradas:**
  - Lanzar objetos `{codigo, mensaje}` ad hoc desde cada servicio: aumentaría inconsistencias.
  - Mostrar solo el mensaje de `HttpErrorResponse`: perdería el discriminador contractual.
  - Mapper HTTP que transforma códigos conocidos en `DetalleError` de dominio.
- **Decisión:** Capturar códigos HTTP y códigos de negocio en mapeadores específicos y conservar `Retry-After` cuando existe.
- **Por qué:** Permite que el caso de uso y la UI decidan sin acoplarse a la forma cruda de Angular.
- **Consecuencias y trade-offs:** Gano mensajes y acciones consistentes; añado archivos de mapper y clasificación de errores.
- **Dónde se ve:** [src/app/features/movimientos/adaptadores/salida/http/http-movimientos.gateway.ts](./src/app/features/movimientos/adaptadores/salida/http/http-movimientos.gateway.ts) y [src/app/features/movimientos/adaptadores/salida/http/](./src/app/features/movimientos/adaptadores/salida/http/).

### D-24 Construir inscripción con puertos y adaptadores por feature
- **Tema:** arquitectura
- **Contexto:** La pantalla debe validar reglas de beneficiarios y llamar el POST sin acoplar la vista al transporte HTTP.
- **Alternativas consideradas:**
  - Resolver el POST desde el componente: menos archivos, pero mezcla estado de formulario, sesión y red.
  - Añadir un servicio global sin puerto: simplifica DI, pero dificulta sustituir el transporte y probar el flujo aislado.
  - Separar dominio, caso de uso, puerto y adaptador HTTP dentro de `features/beneficiarios`.
- **Decisión:** Replicar el patrón hexagonal ya aplicado a Movimientos y cargar el adaptador dentro de la ruta diferida.
- **Por qué:** Las reglas del catálogo son puras y reutilizables por el mock; el contrato HTTP queda aislado y la feature no aumenta el código de ejecución inicial.
- **Consecuencias y trade-offs:** Gano límites claros y pruebas con gateway falso; acepto una estructura más extensa que un único componente.
- **Dónde se ve:** [src/app/features/beneficiarios/](./src/app/features/beneficiarios/) y [src/app/features/beneficiarios/adaptadores/entrada/beneficiarios.routes.ts](./src/app/features/beneficiarios/adaptadores/entrada/beneficiarios.routes.ts).

### D-25 Mantener los datos del beneficiario solo en memoria
- **Tema:** seguridad
- **Contexto:** El documento y el número de cuenta son datos protegidos y no deben persistir en el equipo compartido.
- **Alternativas consideradas:**
  - `localStorage`, `sessionStorage` o IndexedDB: sobreviven navegación o recarga, pero incumplen la política de datos protegidos.
  - Estado compartido persistente entre rutas: evita reingreso, pero extiende innecesariamente la vida de los datos.
  - Mantener el formulario en memoria durante su montaje y limpiarlo al éxito o destrucción.
- **Decisión:** No persistir los campos; conservar el formulario en memoria para que ir a buscar el token no pierda lo digitado.
- **Por qué:** Resuelve la pausa física del tesorero sin dejar documento ni cuenta en almacenamiento del navegador.
- **Consecuencias y trade-offs:** Gano una vida acotada para datos sensibles; si recarga o navega fuera de la pantalla, deberá volver a ingresarlos.
- **Dónde se ve:** [src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.ts](./src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.ts) y su plantilla.

### D-26 Renovar sesión y rotar CSRF antes de inscribir
- **Tema:** seguridad
- **Contexto:** La sesión puede vencer mientras el tesorero completa el formulario y CSRF puede rotar.
- **Alternativas consideradas:**
  - Enviar directamente el POST con el token inicial: falla si el token rotó o la sesión venció.
  - Mantener una solicitud periódica en segundo plano: genera tráfico y puede renovar una sesión mientras el usuario no está presente.
  - Renovar al enviar, reemplazar el token en memoria y después ejecutar el POST; redirigir en `401`.
- **Decisión:** Renovar una sola vez al momento de enviar y mantener el token CSRF vigente en un store en memoria.
- **Por qué:** Confirma la sesión cerca de la operación protegida y respeta que la SPA nunca lea ni envíe `Authorization`.
- **Consecuencias y trade-offs:** Gano token actualizado y un fallo de sesión explícito; el submit agrega una petición secuencial y la URL del portal se configura por ambiente.
- **Dónde se ve:** [src/app/core/csrf/token-csrf.store.ts](./src/app/core/csrf/token-csrf.store.ts), [src/app/core/session/portal-redirector.ts](./src/app/core/session/portal-redirector.ts) y el gateway HTTP de beneficiarios.

### D-27 Reutilizar la misma clave en reintentos inciertos
- **Tema:** seguridad
- **Contexto:** Un timeout o una respuesta de red perdida no revela si el servidor ya inscribió al beneficiario.
- **Alternativas consideradas:**
  - Crear un UUID nuevo en cada clic: puede convertir el reintento en una segunda inscripción.
  - Reintentar automáticamente: oculta el resultado al usuario y puede competir con una petición aún en curso.
  - Guardar payload y UUID en memoria; bloquear la edición y ofrecer reintento manual con la misma clave.
- **Decisión:** Ignorar doble clic; si la respuesta es incierta, retener la carga exacta y reutilizar el UUID v4 original.
- **Por qué:** Coincide con la idempotencia de 24 horas del servidor y no intenta deduplicar mediante almacenamiento local de datos sensibles.
- **Consecuencias y trade-offs:** Gano seguridad ante reintentos; tras un cierre o recarga no se restaura el formulario y el usuario debe verificar el resultado con el banco.
- **Dónde se ve:** [src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.ts](./src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.ts) y [test/app/features/beneficiarios/](./test/app/features/beneficiarios/).

### D-28 Validar con controles asociados y mensajes accesibles
- **Tema:** pruebas
- **Contexto:** La pantalla contiene datos sensibles, errores de campo, estado de envío y una operación financiera protegida.
- **Alternativas consideradas:**
  - Mensajes solo visuales o validación nativa del navegador: no garantiza asociaciones programáticas ni resultados uniformes entre navegadores.
  - Añadir una librería UI: ofrece componentes listos, pero introduce dependencia y estilos extra.
  - Formularios reactivos con etiqueta, instrucciones y errores referenciados por `aria-describedby`, más regiones de estado.
- **Decisión:** Usar Angular Reactive Forms, campos etiquetados, foco al primer error, anuncios de estado y pruebas estructurales del DOM.
- **Por qué:** Mantiene comportamiento explícito y accesible sin aumentar dependencias.
- **Consecuencias y trade-offs:** Gano validación de cliente consistente y errores vinculados; una auditoría axe, lectores de pantalla y pruebas manuales en Chrome, Edge y Firefox siguen pendientes.
- **Dónde se ve:** [src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.html](./src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.html) y [test/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.spec.ts](./test/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.spec.ts).

## Lo que dejé fuera y por qué

- **Backend real y persistencia de base de datos:** el alcance se presentó como API simulada dentro de Angular; construir un servidor ampliaría procesos, autenticación y despliegue sin una necesidad explícita.
- **Cookies `HttpOnly`, `Secure` y `SameSite=Strict` reales:** JavaScript no puede crear ni leer una cookie `HttpOnly`; el mock representa el estado del servidor, no afirma un comportamiento real del navegador.
- **Consulta de beneficiarios inscritos:** el reto no define el endpoint de listado; esta parte solo cubre la inscripción.
- **Búsqueda y paginación visibles:** la solución usa el rango fijo indicado y mantiene la primera página; la API sí admite cursor por contrato.
- **Saldo posterior en la tabla:** el dato existe en el modelo, pero no estaba definido como parte visual de la vista final.
- **Autorización real de cuenta:** el mock contiene escenarios como `SIN_PERMISO_CUENTA`, pero no representa identidades ni roles reales.
- **Auditoría automática axe, lectores de pantalla y revisión manual en Chrome, Edge y Firefox:** no estaban disponibles en la infraestructura; hay pruebas de estructura y asociaciones accesibles del formulario.
- **Medición de rendimiento con perfiles reales:** se hizo build y tamaño inicial, pero no se midieron dispositivos, latencia de red ni CPU reales.
- **Lint:** no había configuración ni script; no se introdujo solo para cumplir esta entrega.
- **Herramientas externas, librerías nuevas o servidores adicionales:** la solución debía ser reproducible con Angular, RxJS y npm sin dependencias nuevas.

## Si tuviera más tiempo

1. Añadiría pruebas end-to-end en navegador para verificar rutas, consulta inicial, reintentos y escenarios visibles.
2. Mediría carga real en varios perfiles de CPU/red y ajustaría la carga diferida si fuera necesario.
3. Inyectaría un reloj de aplicación (`Clock`) para eliminar dependencia directa de `new Date()` y facilitar pruebas de vencimiento e idempotencia.
4. Añadiría una revisión de accesibilidad automática y una revisión manual de teclado, foco, contraste y lectores de pantalla.
5. Mejoraría la observabilidad del mock con logs estructurados solo en desarrollo y sin datos sensibles.
6. Extraería validadores reutilizables de beneficiarios para compartirlos entre mock y una futura pantalla.
7. Documentaría el contrato de errores y pruebas HTTP con ejemplos adicionales de cabeceras.
8. Configuraría lint y formato automático como parte de CI si el proyecto pasara a un equipo real.
