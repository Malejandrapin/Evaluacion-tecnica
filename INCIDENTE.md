# Análisis del incidente INC-2026-1107

## Resumen

La búsqueda sí encontró el recaudo. La API respondió que `RC-448120` tenía una coincidencia y el navegador llegó a mostrarla; después, una respuesta tardía de una búsqueda anterior reemplazó esos resultados mientras el campo seguía mostrando la referencia completa. La tesorera interpretó esa lista incompleta como ausencia del recaudo y lo cobró de nuevo.

## Hipótesis descartadas con evidencia

| Hipótesis | Evidencia del registro | Conclusión |
|---|---|---|
| El CDN devolvió una respuesta vieja o incorrecta. | Las 9 peticiones registran `cache-control: no-store` y `x-cache: MISS`. Además, la consulta directa a la API para `RC-448120` devuelve el movimiento de 1.870.000 COP. | No explica el resultado visible. |
| La API no encontró el recaudo o la búsqueda por referencia falla. | `req#47`, con `texto=RC-448120`, informa una coincidencia; a las 07:42:19.436 el navegador registra una fila. | La búsqueda específica funcionó. |
| La aplicación no pudo interpretar la respuesta de la búsqueda correcta. | El RUM registra `render lista filas=1 total=1` inmediatamente después de la respuesta de `req#47`. | El dato se recibió y se representó correctamente en ese momento. |
| El recaudo no existía en el origen de datos. | La consulta directa y `req#47` identifican la misma referencia, monto, naturaleza, estado y fecha del movimiento. | La evidencia contradice esta hipótesis. |

## Causa raíz

La interfaz enviaba una petición por cada tecla, sin debounce ni cancelación/secuenciación de las búsquedas anteriores. Entre 07:42:18.121 y 07:42:18.982 se enviaron siete consultas, desde `RC-` hasta `RC-448120`. Las respuestas llegaron fuera de orden y todas podían actualizar la lista:

1. `req#47` (`RC-448120`) devolvió una coincidencia y se mostró.
2. Después llegaron respuestas de consultas más amplias, entre ellas `req#41` (`RC-`, 4.870 coincidencias), `req#42` (`RC-4`, 1.902) y `req#43` (`RC-44`, 1.180).
3. La última respuesta visible fue la de `req#43`: el registro confirma `total=1180` mientras el campo de búsqueda mostraba `RC-448120`.
4. `req#43` también había recibido `429 LIMITE_EXCEDIDO`; el cliente programó un reintento automático de esa búsqueda obsoleta. El reintento amplificó la concurrencia en vez de resolverla.
5. Cada respuesta estaba limitada a 100 filas. Por ello, mostrar las primeras 100 de una búsqueda amplia no demuestra que la referencia buscada no exista en el resto de coincidencias.

La causa inmediata fue permitir que una respuesta antigua sustituyera el resultado de la intención de búsqueda actual. La búsqueda sin debounce saturó además el límite de solicitudes y el renderizado de miles de resultados; el heap subió de 96 MB a 118 MB y se registró una tarea larga de 380 ms. Esos datos son señales del impacto de rendimiento, no evidencia de un fallo del CDN ni de la API.

## Prevención en esta solución

- La entrada espera 350 ms de inactividad antes de consultar; solo envía texto de al menos tres caracteres, como exige el contrato.
- El flujo RxJS usa `switchMap`: una nueva búsqueda desuscribe/cancela la petición anterior inmediatamente, incluso durante la espera del debounce. Una respuesta obsoleta no puede cambiar la lista actual.
- No hay reintentos automáticos. Ante `429`, se respeta `Retry-After` y se habilita el reintento explícito solo después de la espera.
- El primer lote y los siguientes usan el máximo contractual de 500 filas. El cursor se recorre al desplazarse, sin botones de paginación.
- La tabla virtualiza las filas del DOM y mantiene solo la ventana visible más un margen, incluso cuando se han cargado los 50.000 movimientos.
- El contador distingue las coincidencias aproximadas reportadas por el contrato de las filas ya descargadas; la interfaz informa cuándo aún faltan lotes.

Las pruebas de `MovimientosStore` cubren el debounce, la cancelación de la consulta anterior, la protección frente a una respuesta tardía y la carga secuencial de páginas. La prueba de tabla construye 50.000 filas y verifica que el DOM permanezca acotado al desplazarse.