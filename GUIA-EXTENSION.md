# Guía de extensión: pantalla «Beneficiarios inscritos»

Esta guía sigue la arquitectura hexagonal y las convenciones del proyecto. Está escrita para implementar la siguiente pantalla del plan sin trasladar reglas de negocio al componente.

## 1. Antes de empezar: confirmar el contrato de lectura

El contrato disponible en `RETO-TECNICO.md` define `POST /beneficiarios` y `POST /sesion/renovar`, pero **no define un `GET` para consultar beneficiarios**. La respuesta de inscripción solo entrega ID, estado y fecha de activación; no permite construir una lista completa. No inventes un endpoint y no trates el estado en memoria del mock como una lista persistente del banco.

Antes de implementar el adaptador HTTP, solicita que el contrato aprobado especifique:

- ruta, método, filtros y orden estable;
- cursor/límite, total y significado de sus valores;
- forma de cada fila, estados posibles y fechas;
- comportamiento de `401`, `403`, `429`, `503` y `Retry-After`;
- permisos de cuenta, campos sensibles que nunca se deben devolver y regla de enmascaramiento;
- criterios de orden y actualización cuando un beneficiario pasa de `PENDIENTE_ACTIVACION` a activo.

Como propuesta para revisión del dueño de API (no como contrato ya existente), devolver solo los datos mínimos de presentación: `beneficiarioId`, `nombre` de visualización, entidad, tipo de cuenta, número de cuenta enmascarado, estado, `activoDesde` y cursor/total si se pagina. No pedir ni mostrar documento, correo, clave dinámica o número completo de cuenta. Implementa únicamente después de que backend y producto aprueben el contrato y sus permisos.

## 2. Mapa de arquitectura y ubicaciones

Cada feature mantiene sus capas separadas:

```text
src/app/features/beneficiarios/
  domain/                          modelo y reglas puras
  application/                     caso de uso y puerto de salida
  adaptadores/entrada/ui/          páginas y componentes Angular
  adaptadores/salida/http/         DTO mapper y gateway HTTP
```

La pantalla actual es `adaptadores/entrada/ui/inscripcion.page.ts`; el caso de uso y puerto actuales son `application/inscribir-beneficiario.ts` y `application/puertos/salida/beneficiarios.gateway.ts`. Las rutas de esta feature se cargan de forma diferida desde `adaptadores/entrada/beneficiarios.routes.ts`. La navegación global está en `src/app/app.html`.

Las pruebas viven fuera del código de producción, en `test/app/`, replicando la ruta de `src/app/`. Reutiliza el alias `@app/*` para producción y `@testing/*` para fixtures; no guardes archivos de prueba bajo `src/`.

## 3. Implementación paso a paso

1. **Define el modelo de lectura.** Añade en `domain/` un tipo distinto al payload de inscripción. Incluye solo los campos aprobados por el contrato. No reutilices `DatosBeneficiario`: contiene documento, cuenta completa, correo y clave dinámica.
2. **Añade el puerto/caso de uso.** Expón una operación `listar` en el puerto de lectura (puede ampliarse `BeneficiariosGateway` si el contrato queda claro, o crearse un puerto de consulta separado si separar lectura/escritura simplifica las dependencias). Añade un caso de uso que valide filtros/cursor y devuelva un resultado tipado; no importes Angular en `domain/` ni en `application/`.
3. **Implementa el adaptador HTTP.** Añade DTOs en `src/app/api-contracts/beneficiarios.dto.ts` y un mapper que reciba `unknown`, compruebe forma, tipos, estados, cursor y campos enmascarados. Usa `HttpClient`, `BASE_API` y el transporte de sesión existente; no agregues `Authorization` ni CSRF a un `GET` salvo que el contrato aprobado lo exija. Traduce códigos HTTP a errores del dominio sin incluir cuerpos sensibles en mensajes/logs.
4. **Crea la pantalla de consulta.** Añade una página standalone y componentes pequeños en `adaptadores/entrada/ui/`. La página coordina el estado de UI; no contiene reglas de negocio ni llama directamente a `HttpClient`. Conserva estados explícitos de carga, error, vacío y éxito. Si la lista puede ser grande, usa cursor al desplazarse y virtualización; evita botones de paginación si el requisito comercial también aplica aquí.
5. **Registra la ruta de forma diferida.** Añade la ruta bajo el grupo `beneficiarios` en `beneficiarios.routes.ts`, carga la página con `loadComponent` y provee el caso de uso/puerto y gateway en el alcance de la ruta. Mantén `/beneficiarios/nuevo` funcionando. Añade el enlace a `src/app/app.html` con texto accesible.
6. **Prueba los límites de cada capa.** En `test/app/features/beneficiarios/`, prueba el caso de uso sin Angular, el mapeo de DTO inválido/válido, los errores HTTP y la página con un gateway falso. Incluye cursor, lista vacía, errores recuperables, respuestas tardías y protección de datos. No uses cuentas/documentos reales en fixtures.
7. **Verifica accesibilidad y rendimiento.** Etiqueta controles, conserva encabezados de tabla semánticos, enfoca errores, anuncia cambios sin mover el foco, soporta teclado y respeta movimiento reducido. Mide la lista con el mayor volumen contractual, no solo el fixture pequeño.

## 4. Estados y seguridad de la interfaz

- **Carga:** indicar que se está consultando; no mostrar datos ficticios como si fueran resultado del servidor.
- **Vacío:** distinguir “consulta correcta sin registros” de “error” y ofrecer una acción apropiada.
- **Error:** explicar qué puede hacer la persona. Respeta `Retry-After`; no programes reintentos automáticos de `429`.
- **Éxito:** mostrar el nombre y la entidad autorizados, tipo de cuenta, número enmascarado, estado y fecha que defina el contrato. Nunca renderizar el número completo de cuenta o documentos.
- **Datos:** no almacenar respuestas sensibles en `localStorage`, `sessionStorage` o IndexedDB; no incluirlas en URLs, logs ni telemetría. Limpia referencias de estado al destruir la pantalla cuando corresponda.
- **Permiso/sesión:** ante `401`, usa el flujo de redirección existente; ante `403`, no presentes datos de otra cuenta ni reintentes.

## 5. Criterios de terminado

- El contrato de lectura y permisos está aprobado; el cliente no ha creado endpoints por su cuenta.
- La ruta es diferida, no rompe inscripción y respeta capas/puertos.
- DTOs se validan desde `unknown`; no hay `any`, secretos ni datos completos de cuenta en la UI.
- Pruebas automáticas cubren el caso de uso, errores, DTOs y estados de pantalla.
- `npm test` y `npm run build` terminan correctamente.
- Se comprueban teclado, lector de pantalla/revisión automática de accesibilidad y rendimiento de la vista de mayor volumen en Chrome, Edge y Firefox soportados.