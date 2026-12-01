# Navegación y actividad reciente

## Cambios de interfaz

- El selector de apariencia queda en la barra superior junto a la búsqueda.
- El Panel de Portafolio presenta Panorama, Asignado a ti, Estado y riesgo, y Por atender como pestañas accesibles por teclado.
- El panel ya no repite accesos rápidos ni el KPI de registros visibles.
- Planificación se presenta a Super Admin, Director, Gerente y Jefatura. Auditor conserva la consulta de las auditorías asignadas desde Auditorías activas.
- La entrada «Mi rol y solicitudes» deja de formar parte de la navegación; los enlaces antiguos regresan al Panel de Portafolio.

## Bitácora y conservación

En modo `memory`, los registros temporales de actividad se eliminan cuando superan siete días. La purga se ejecuta al registrar o consultar actividad y, automáticamente, cada minuto mientras el backend está activo; se conserva el límite de 1,000 eventos. En modo Supabase, los registros formales de `vera_audit_events` no se eliminan con esta política. La pantalla Bitácora y su endpoint de actividad reciente limitan su consulta a los últimos siete días, sin cambiar la retención del historial formal. Los logs de salida del proceso siguen la política de su entorno de ejecución.

La lista reciente permite filtrar por persona y tipo de evento. Los filtros no cambian el historial almacenado ni el alcance de datos que autoriza el servidor.

La cola de pendientes permite combinar el tipo de actividad con una búsqueda local por título, descripción, folio o fecha objetivo y un filtro de prioridad. La lista de acciones ofrece búsqueda local dentro de la vista activa. Ambos controles operan sobre los datos ya autorizados que recibió la pantalla; no amplían consultas ni permisos.

En el inicio del Asistente, las señales y prioridades del portafolio quedan bajo una sección desplegable para mantener la conversación como foco inicial. El contenido y sus enlaces permanecen disponibles; solo cambia su presentación.

## Interpretación de riesgo

La matriz del Panel de Portafolio resume los niveles de probabilidad e impacto registrados para auditorías activas. No se etiqueta como riesgo residual ni recalcula los valores. VERA todavía requiere una metodología aprobada antes de presentar un cálculo residual.

## Límite de carga de archivos

La carga desplegada admite actualmente archivos de hasta 3 MB por archivo. No se anuncia un límite de 200 MB: alcanzarlo requiere una ruta de carga directa y reanudable compatible con Storage, control de permisos, límites del proveedor y pruebas de extremo a extremo. Cambiar solo la validación visual o el límite HTTP no sería suficiente.
