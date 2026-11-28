Inicio: 18:51 · Fin de la Parte 1: 19:31 · Fin: 20:59

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | El enunciado permite una solución frontend con API simulada y no exige un backend real. | El README describe un interceptor que implementa los endpoints dentro del navegador y el proyecto no contiene servidor. | Habría que sustituir el mock por servicios HTTP reales, mover persistencia y seguridad al servidor y actualizar las pruebas. |
| S-02 | Los datos simulados pueden convivir únicamente en memoria durante la sesión de la página. | La lista de requisitos no pide persistir beneficiarios ni sesiones entre recargas; además, evita afirmar una seguridad que el navegador no puede ofrecer. | Añadiríamos persistencia real y acordaríamos la política de cifrado, caducidad y limpieza. |
| S-03 | Angular 22 estaba disponible y era la tecnología esperada por el proyecto generado. | Ya estaba configurado en `package.json` y el reto solicita una aplicación Angular. | Actualizar o migraríamos el proyecto a la versión que imponga el evaluador, verificando APIs y pruebas. |
| S-04 | La cuenta activa es `CC-0001-4471` y el rango visible es del 1 al 20 de noviembre de 2026. | Es el dato indicado en el README y coincide con los valores por defecto de la consulta. | Cambiaríamos la configuración inicial y añadiríamos selección de cuenta/rango si el enunciado lo exigiera. |
| S-05 | “200 kB” del paquete se interpreta como JavaScript inicial transferido y no como el tamaño de todos los recursos sin comprimir. | El build produce 75,38 kB iniciales estimados en transferencia; el total inicial sin comprimir es 277,86 kB y supera el warning interno de 260 kB. | Ajustaríamos visualización, caché o carga diferida hasta cumplir la métrica exacta que evaluara el reto. |
| S-06 | El escenario se activa mediante `?escenario=<nombre>` y no requiere una pantalla administrativa. | Es la forma documentada en el README y permite probar casos sin ampliar la interfaz. | Crearíamos una UI de selección o una fuente de configuración externa según el contrato acordado. |
| S-07 | Las fechas del mock se controlan con el reloj de la máquina durante las pruebas, pero se pueden interceptar con `Date` falso. | Permite probar vencimiento e idempotencia sin esperas reales de horas. | Usaríamos un reloj inyectado o pruebas temporales coordinadas con el entorno. |
| S-08 | La URL del portal para reautenticación es `/`, porque el reto no proporciona una URL de producción. | El cliente requiere una navegación completa al detectar `401 SESION_VENCIDA`; el valor actual es un placeholder local. | Configuraríamos la URL oficial por ambiente sin almacenar ni transportar credenciales desde la SPA. |

## Decisiones

Las decisiones D-01 a D-34 registran lo que se eligió durante el desarrollo. La mayoría se implementó; D-22 y D-32 son decisiones explícitas de no implementar algo y están marcadas como tales. D-17 describe la primera versión de la vista y su alcance se actualizó después con D-29 y D-30. La sección final distingue las decisiones aplicadas de lo que quedó pendiente o fuera del alcance.

### D-01 Elegir Angular como tecnología base
- **Tema:** stack
- **Contexto:** El proyecto debía mostrar movimientos en una interfaz web y ya tenía una base Angular. Además, Angular es parte de las herramientas que uso en el día a día en mi trabajo actual, por lo que podía aprovechar esa experiencia y concentrar el tiempo en resolver el reto.
- **Alternativas consideradas:**
  - Angular: integración directa con el proyecto, DI, Router, HttpClient y Signals; exige conocer su estructura de módulos/componentes.
  - React: podría ser más ligero y flexible, pero habría que migrar toda la base y configurar enrutamiento y HTTP de otra forma.
  - Vue: también permitiría construir rápido, pero no estaba presente en el proyecto y cambiaría las convenciones de la evaluación.
- **Decisión:** Mantener Angular 22 y no introducir otro framework.
- **Por qué:** Evita una migración innecesaria y usa Angular Router, HttpClient e interceptores disponibles en el stack existente.
- **Consecuencias y trade-offs:** Gano coherencia y una base compilable; acepto más configuración y un paquete mayor que una solución mínima sin framework.
- **Dónde se ve:** [package.json](./package.json), [angular.json](./angular.json) y [src/app/app.config.ts](./src/app/app.config.ts).

### D-02 Aplicar arquitectura hexagonal por feature y principios de código limpio y DRY
- **Tema:** arquitectura
- **Contexto:** La pantalla necesita consultar un gateway HTTP, pero las reglas de dominio y presentación deberían poder cambiar sin acoplarse a una implementación concreta. Elegí este enfoque porque también lo uso en mi trabajo actual y conozco sus límites y beneficios.
- **Alternativas consideradas:**
  - Componentes y servicios planos: más simples, pero mezclarían HTTP, normalización y estado en pocos archivos.
  - Arquitectura por capas global: separaría responsabilidades, pero no encajaría tan naturalmente con una sola feature reutilizable.
  - Hexagonal por feature: mantiene dominio, aplicación y adaptadores separados con puertos explícitos.
  - Repetir lógica o crear abstracciones para cada similitud: lo primero favorece inconsistencias; lo segundo puede añadir complejidad antes de que exista una necesidad real.
- **Decisión:** Adoptar hexagonal dentro de `features/movimientos`, con dominio, aplicación y adaptadores de entrada/salida; aplicar código limpio y DRY cuando mejoren la claridad o eliminen duplicación real, sin abstraer por anticipado.
- **Por qué:** Permite cambiar la implementación del gateway sin alterar el caso de uso y hace visibles las responsabilidades en la sustentación. La familiaridad con este enfoque, junto con prácticas de código limpio y DRY, ayudó a mantener responsabilidades claras y evitar duplicación sin crear abstracciones innecesarias.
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

### D-17 Construir la vista inicial con rango fijo
- **Tema:** diseño
- **Contexto:** El enunciado muestra una vista inicial y el mock tiene exactamente el rango disponible.
- **Alternativas consideradas:**
  - Selector de fechas completo: ampliaría alcance y exigiría validar rangos desde la UI.
  - Carga automática sin rango visible: sería menos clara para el usuario.
  - Constante visible con consulta fija; la primera entrega consultaba solo el lote inicial.
- **Decisión:** Mantener el rango fijo `1 al 20 de noviembre de 2026` y ampliar en Parte 3 la consulta con búsqueda y carga progresiva sin paginación visible.
- **Por qué:** El rango coincide con el mes de datos del reto; la Parte 3 exige que el tesorero pueda recorrer los 50.000 movimientos.
- **Consecuencias y trade-offs:** Evito controles de fechas fuera del alcance; acepto que el rango requiere actualización cuando cambie el periodo de negocio. La decisión inicial de limitar la pantalla a la primera página quedó reemplazada por D-29 y D-30, que incorporan carga progresiva y virtualización.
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

### D-21 Evitar dependencias de ejecución adicionales
- **Tema:** proceso
- **Contexto:** Había que entregar una solución funcional sin aumentar innecesariamente el paquete ni la superficie de mantenimiento.
- **Alternativas consideradas:**
  - Librería UI: podría acelerar tablas y alertas, pero exigiría estilos y dependencias adicionales.
  - Librería decimal o estado: resolvería problemas generales, pero duplicaría capacidades disponibles con `bigint` y Signals.
  - Implementación con APIs y paquetes existentes.
- **Decisión:** No añadir dependencias de ejecución para UI, estado, decimales o utilidades. Se aceptó `axe-core` como dependencia de desarrollo para las pruebas de accesibilidad descritas en D-33.
- **Por qué:** Reducía el peso y mantenimiento del paquete de producción, sin impedir incorporar herramientas de prueba que no se entregan al usuario.
- **Consecuencias y trade-offs:** Gano un paquete de ejecución más acotado; algunos componentes y utilidades se implementan con las capacidades existentes.
- **Dónde se ve:** [package.json](./package.json) y el árbol de [src/app/shared/](./src/app/shared/).

### D-22 [Se decidió no implementar] No configurar lint automático en esta entrega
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
- **Consecuencias y trade-offs:** Gano validación de cliente consistente y errores vinculados; axe automatizado cubre WCAG A-AA salvo contraste en jsdom. Lectores de pantalla y pruebas manuales en Chrome, Edge y Firefox siguen pendientes.
- **Dónde se ve:** [src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.html](./src/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.html) y [test/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.spec.ts](./test/app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page.spec.ts).

### D-29 Cargar los movimientos al desplazarse, sin botones de paginación
- **Tema:** rendimiento | diseño
- **Contexto:** El tesorero debe recorrer los 50.000 movimientos en una única lista; el contrato limita cada respuesta a 500 y usa cursor.
- **Alternativas consideradas:**
  - Descargar 50.000 filas en una petición: incumple el máximo de 500 y aumenta latencia/memoria inicial.
  - Botones de paginación: contradice la experiencia pedida.
  - Solicitar el siguiente cursor al acercarse al final de la región desplazable.
- **Decisión:** Solicitar 500 filas por lote y concatenarlas a la lista cuando el usuario se acerca al final; no presentar controles de página.
- **Por qué:** Mantiene el trabajo inicial acotado y respeta el contrato, pero permite recorrer todo el mes. Una espera mínima de 125 ms entre lotes limita la carga a 8 solicitudes/s, por debajo del máximo común de 10.
- **Consecuencias y trade-offs:** La lista queda parcialmente cargada mientras se recorre; errores del siguiente lote conservan los datos visibles y permiten reintento explícito.
- **Dónde se ve:** [src/app/features/movimientos/adaptadores/entrada/ui/movimientos.store.ts](./src/app/features/movimientos/adaptadores/entrada/ui/movimientos.store.ts) y [src/app/features/movimientos/adaptadores/entrada/ui/components/tabla-movimientos/tabla-movimientos.html](./src/app/features/movimientos/adaptadores/entrada/ui/components/tabla-movimientos/tabla-movimientos.html).

### D-30 Virtualizar la tabla de movimientos
- **Tema:** rendimiento | accesibilidad
- **Contexto:** Aunque se soliciten lotes, el DOM podría acumular hasta 50.000 filas al final del recorrido y degradar scroll, render y memoria.
- **Alternativas consideradas:**
  - Mantener todos los nodos de tabla: simple, pero el número de nodos crece con el recorrido.
  - Añadir una librería de virtualización: abstrae mediciones, pero introduce peso/dependencia.
  - Mantener una ventana de filas y filas separadoras con altura reservada.
- **Decisión:** Usar una ventana virtualizada de filas de altura fija, con margen, dentro de una región desplazable accesible por teclado.
- **Por qué:** La fila fija permite calcular la ventana sin renderizar todo el conjunto; no se añadió dependencia.
- **Consecuencias y trade-offs:** Descripción larga se trunca visualmente y se conserva en `title`; la accesibilidad de virtualización debe verificarse con lector de pantalla y en navegadores objetivo.
- **Dónde se ve:** [src/app/features/movimientos/adaptadores/entrada/ui/components/tabla-movimientos/tabla-movimientos.ts](./src/app/features/movimientos/adaptadores/entrada/ui/components/tabla-movimientos/tabla-movimientos.ts), [src/styles.css](./src/styles.css) y [test/app/features/movimientos/adaptadores/entrada/ui/components/tabla-movimientos/tabla-movimientos.spec.ts](./test/app/features/movimientos/adaptadores/entrada/ui/components/tabla-movimientos/tabla-movimientos.spec.ts).

### D-31 Debouncear y cancelar búsquedas anteriores
- **Tema:** rendimiento | confiabilidad
- **Contexto:** INC-2026-1107 muestra que las respuestas fuera de orden y una respuesta amplia antigua sustituyeron el resultado correcto; la API limita a 10 solicitudes por segundo.
- **Alternativas consideradas:**
  - Consultar por tecla y permitir que todas las respuestas actualicen la lista: reproduce el incidente.
  - Debounce sin cancelación: todavía permite que una respuesta antigua llegue después.
  - Espera de 350 ms más `switchMap`, contador del backend y reintento manual tras `Retry-After`.
- **Decisión:** Cancelar la suscripción anterior inmediatamente al cambiar la consulta; emitir texto de al menos tres caracteres tras 350 ms de inactividad. No reintentar `429` automáticamente.
- **Por qué:** Reducir llamadas y garantizar que solo la búsqueda vigente publique resultados; mostrar el total aproximado que devuelve la API.
- **Consecuencias y trade-offs:** Se acepta hasta 350 ms de pausa antes de iniciar la búsqueda; una consulta lenta se aborta aunque el usuario vuelva al término anterior.
- **Dónde se ve:** [src/app/features/movimientos/adaptadores/entrada/ui/movimientos.store.ts](./src/app/features/movimientos/adaptadores/entrada/ui/movimientos.store.ts), [src/app/features/movimientos/adaptadores/entrada/ui/movimientos.page.html](./src/app/features/movimientos/adaptadores/entrada/ui/movimientos.page.html) y las pruebas de `MovimientosStore`.

### D-32 [Se decidió no implementar] No inventar el endpoint para beneficiarios inscritos
- **Tema:** API | seguridad | alcance
- **Contexto:** El plan pide la pantalla siguiente, pero el contrato solo define POST de inscripción y renovación de sesión; no hay respuesta de listado.
- **Alternativas consideradas:**
  - Suponer un `GET /beneficiarios` y mostrar campos inventados: oculta la falta de contrato y puede exponer datos protegidos.
  - Listar el mapa temporal del mock: no representa el estado bancario ni sobrevive a una recarga.
  - Documentar la dependencia de contrato y dejar el diseño técnico listo para extenderlo cuando esté aprobado.
- **Decisión:** No añadir un endpoint ni pantalla simulada como servicio real; documentar datos mínimos, seguridad, capas y pasos en `GUIA-EXTENSION.md`.
- **Por qué:** La respuesta de inscripción no contiene los datos necesarios para una lista fiable.
- **Consecuencias y trade-offs:** La futura pantalla queda bloqueada hasta acordar ruta, DTO, cursor, permisos y enmascaramiento con el dueño de API; se evita prometer una lectura que no existe.
- **Dónde se ve:** [GUIA-EXTENSION.md](./GUIA-EXTENSION.md) y [src/app/api-contracts/beneficiarios.dto.ts](./src/app/api-contracts/beneficiarios.dto.ts).

### D-33 Automatizar la revisión de accesibilidad con axe-core
- **Tema:** pruebas | accesibilidad
- **Contexto:** La estructura accesible debía verificarse más allá de pruebas individuales de etiquetas y roles.
- **Alternativas consideradas:**
  - Mantener solo assertions manuales del DOM: no comprueban automáticamente un conjunto amplio de reglas WCAG.
  - Ejecutar axe en jsdom y agregar una dependencia solo de desarrollo.
  - Instalar una herramienta de auditoría en la aplicación de producción: añade peso que no necesita el usuario final.
- **Decisión:** Añadir `axe-core` como dependencia de desarrollo y ejecutar WCAG 2.1/2.2 A-AA desde `npm test`, desactivando `color-contrast` en jsdom.
- **Por qué:** jsdom no implementa canvas para esa regla; el contraste ya está calculado/documentado en estilos, pero requiere verificación manual en navegador.
- **Consecuencias y trade-offs:** Las pruebas detectan problemas estructurales comunes sin aumentar el paquete de producción; no sustituyen contraste, teclado, lector de pantalla ni validación manual.
- **Dónde se ve:** [package.json](./package.json) y [test/app/features/movimientos/adaptadores/entrada/ui/movimientos.accesibilidad.spec.ts](./test/app/features/movimientos/adaptadores/entrada/ui/movimientos.accesibilidad.spec.ts).

### D-34 Memorizar las coincidencias de la API simulada
- **Tema:** rendimiento
- **Contexto:** El handler volvía a filtrar y ordenar 50.000 movimientos para cada cursor. Cargar 100 lotes repetía innecesariamente el mismo trabajo.
- **Alternativas consideradas:**
  - Recalcular y ordenar el conjunto en cada petición: implementación sencilla, pero multiplica trabajo al recorrer el cursor.
  - Memorizar todas las combinaciones sin límite: reduce cómputo, pero permite retener muchas listas filtradas.
  - Mantener hasta cuatro resultados ordenados por referencia débil del dataset y clave de rango/texto.
- **Decisión:** Cachear las cuatro consultas más recientes por conjunto de datos con `WeakMap`, sin mutar el arreglo original.
- **Por qué:** La paginación repite la misma combinación de rango y texto; el límite acota las referencias activas y la referencia débil deja liberar conjuntos de prueba.
- **Consecuencias y trade-offs:** Disminuye el costo de páginas posteriores; cambios mutables del dataset no invalidan la caché, por lo que se asume que el conjunto generado es inmutable.
- **Dónde se ve:** [src/app/mock-api/movimientos-repositorio.ts](./src/app/mock-api/movimientos-repositorio.ts).

## Lo que dejé fuera y por qué

D-22 y D-32 documentan decisiones de no implementar en esta entrega. Los siguientes puntos también quedaron fuera del alcance. No son funcionalidades realizadas ni promesas de implementación; explican qué no se construyó y por qué.

- **Backend real y persistencia de base de datos:** las alternativas eran añadir un servidor y base de datos o mantener el mock frontend definido por el alcance. Elegí el mock para no añadir despliegue, autenticación y almacenamiento que el reto no exigía; por eso los datos simulados no representan persistencia real.
- **Cookies `HttpOnly`, `Secure` y `SameSite=Strict` reales:** las alternativas eran simular el contrato en el navegador o implementar un servidor capaz de emitir cookies seguras. Elegí documentar el límite del mock y no afirmar que JavaScript puede crear o leer una cookie `HttpOnly`.
- **Consulta de beneficiarios inscritos:** las alternativas eran inventar un `GET` o esperar a que el contrato especifique ruta y respuesta. Elegí no inventarlo para no mostrar una lista que no representaría necesariamente los datos del banco; D-32 registra el análisis.
- **Selector de rango:** las alternativas eran mantener el rango contractual fijo o crear controles de fecha y validar rangos adicionales. Elegí el rango fijo para respetar el alcance; sí se implementó la búsqueda y carga incremental descritas en D-29 y D-31.
- **Saldo posterior en la tabla:** las alternativas eran añadirlo a la vista o limitar las columnas a lo definido para la pantalla. Elegí no mostrarlo porque no estaba especificado como requisito visual, aunque el dato exista en el modelo.
- **Autorización real de cuenta:** las alternativas eran conectar identidades y roles a un backend o conservar escenarios de error simulados. Elegí lo segundo porque el proyecto no tiene servidor ni proveedor de identidad; el escenario no equivale a autorización real.
- **Revisión manual con lectores de pantalla y en Chrome, Edge y Firefox:** se podía completar una auditoría en navegadores reales o limitar la verificación a pruebas automatizadas. Se añadieron pruebas con axe-core (D-33), pero la revisión manual de teclado, foco, contraste y lectores de pantalla quedó pendiente y no se presenta como realizada.
- **Medición de rendimiento con perfiles reales:** las alternativas eran medir con dispositivos y perfiles de red/CPU representativos o reportar únicamente build y tamaño del paquete. Se realizó esto último por el tiempo y entorno de la entrega; la medición real queda pendiente.
- **Herramientas de ejecución adicionales:** se podía incorporar infraestructura o librerías de producción para ampliar capacidades, o limitar la solución a Angular, RxJS y npm. Elegí lo segundo para mantener la entrega reproducible y acotada; `axe-core` se incorporó solo para pruebas, no al paquete de ejecución.

## Si tuviera más tiempo

Las siguientes son mejoras que propondría para una iteración futura; no forman parte de lo implementado ni de los criterios que guiaron el alcance actual.

1. Añadiría filtros por campo en tablas y búsquedas para permitir análisis más preciso de la información, incluida la posibilidad de combinar criterios y visualizar claramente los filtros activos.
2. Evolucionaría la interfaz hacia diseño atómico y una biblioteca de componentes reutilizables —átomos, moléculas y organismos— para homogeneizar estados, espaciados, tipografías y comportamientos.
3. Mejoraría integralmente el diseño visual y la experiencia de usuario, cuidando jerarquía, densidad de información, estados vacíos y de carga, responsive, microinteracciones y consistencia con el resto de un futuro sistema de diseño.
4. Añadiría pruebas end-to-end en navegador para verificar rutas, consulta inicial, reintentos y escenarios visibles.
5. Mediría carga real en varios perfiles de CPU/red y ajustaría la carga diferida si fuera necesario.
6. Completaría la revisión de accesibilidad con pruebas manuales de teclado, foco, contraste y lectores de pantalla en navegadores reales, como complemento a axe-core.
7. Mejoraría la observabilidad del mock con logs estructurados solo en desarrollo y sin datos sensibles.
8. Extraería validadores reutilizables de beneficiarios para compartirlos entre mock y una futura pantalla.
9. Documentaría el contrato de errores y pruebas HTTP con ejemplos adicionales de cabeceras.
10. Configuraría lint y formato automático como parte de CI si el proyecto pasara a un equipo real.
11. Validaria mejor la cobertura
