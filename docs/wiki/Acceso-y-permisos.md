# Acceso y permisos

La regla vigente se obtiene de [`backend/config/roles.js`](../../backend/config/roles.js), las rutas HTTP y las comprobaciones del registro en el controlador o servicio. La pantalla puede ocultar una acción, pero eso **no autoriza ni protege** la API. Las pruebas de integración cubren acceso permitido y denegado por rol; esta matriz debe revisarse al cambiar una ruta.

## Matriz vigente por módulo

“Lectura con alcance” significa que la API comprueba las unidades organizativas disponibles y, para AUDITOR, limita además los expedientes, riesgos y relaciones a sus asignaciones. Los registros históricos sin unidad organizativa conservan la visibilidad existente. Una autorización sobre un rol no sustituye la comprobación del registro concreto.

| Módulo / operación | SUPER_ADMIN | DIRECTOR | GERENTE | AUDITOR | JEFATURA |
| --- | --- | --- | --- | --- | --- |
| Panel, planificación, auditorías, trimestres y reportes | Lectura con alcance | Lectura con alcance | Lectura con alcance | Solo asignaciones | Lectura con alcance |
| Propuestas: crear | Sí | No | Sí | No | Sí |
| Propuestas: editar | Sí | No | Sí | No | Solo propias y abiertas |
| Propuestas: aprobar, iniciar, cerrar o rechazar | Sí | No | Sí | No | No |
| Propuestas: eliminar (sujeto a estado) | Sí | No | Sí | No | No |
| Directorio de usuarios: consultar | Sí | Sí | No | No | No |
| Cuentas: cambiar rol o estado | Sí | No | No | No | No |
| Riesgos: consultar | Sí | Sí | Sí | Solo asignados | Sí |
| Riesgos: registrar/evaluar en general | Sí | No | Sí | No | No |
| Riesgos vinculados a una auditoría: registrar, editar, evaluar o desvincular | Sí | No | Sí | Solo en auditorías asignadas | No |
| Controles: consultar | Sí | Sí | Sí | Solo relacionados con asignaciones | Sí |
| Controles: crear o evaluar | Sí | No | Sí | Sí, en su alcance y con responsable propio | No |
| Controles: editar | Sí | No | Sí | No | No |
| Hallazgos: consultar | Sí | Sí | Sí | Solo relacionados con asignaciones | Sí |
| Hallazgos: crear o solicitar cierre | Sí | No | Sí | Sí, en su alcance | No |
| Hallazgos: editar o decidir cierre | Sí | No | Sí | No | No |
| Evidencias y comentarios: consultar | Sí | Sí | Sí | En su alcance | En su alcance |
| Evidencias/comentarios: registrar | Sí | No | Sí | Sí | Sí |
| Adjuntar evidencia directamente a una auditoría | Sí | No | Sí | No | No |
| Compromisos: consultar y gestionar los propios | Sí | Solo consulta | Consulta y gestiona los propios | Consulta y gestiona los propios | Consulta y gestiona los propios |
| Compromisos: reasignar | Sí | No | Sí | No | No |
| Notificaciones: consultar | Sí | Sí | Sí | Sí | Sí |
| Notificaciones: marcar leídas/no leídas | Sí | No | Sí | Sí | Sí |
| Actividad reciente | Solo eventos de registros visibles | Solo eventos de registros visibles | Solo eventos de registros visibles | Solo eventos de asignaciones visibles | Solo eventos de registros visibles |
| Bitácora de auditoría completa | Sí | No | No | No | No |
| Mapa del negocio: consultar registros permitidos | Sí | Sí | Sí | Sí | Sí |
| Mapa del negocio: publicar/editar versiones, importar o administrar ámbitos | Sí | No | No | No | No |
| Biblioteca y método de riesgos: consultar | Sí | Sí | Sí | Sí | Sí |
| Biblioteca/método de riesgos: administrar | Sí | No | No | No | No |

Las operaciones que no aparecen como permitidas no tienen una ruta de escritura autorizada. En particular, no hay una operación general de eliminación de riesgos, controles o hallazgos. El cierre de un hallazgo requiere solicitud y una decisión separada; la persona solicitante no puede aprobar su propia solicitud. Las solicitudes de cambio de rol son propias de la cuenta y solo SUPER_ADMIN puede resolverlas. El asistente aplica las mismas reglas de las operaciones que invoca; no crea permisos adicionales.

### Acciones de registro comunes

SUPER_ADMIN, GERENTE, AUDITOR y JEFATURA pueden crear compromisos, actualizar los asignados a su cuenta, registrar evidencias y comentarios, y marcar notificaciones como leídas. DIRECTOR conserva lectura, pero no esas escrituras. La API sigue verificando responsable, fuente visible, asignación y unidad antes de escribir; solo SUPER_ADMIN y GERENTE pueden reasignar compromisos. `AUDIT_PROPOSAL_CREATE_ROLES`, `PLANNING_APPROVE_ROLES`, `RISK_CONTROL_MANAGE_ROLES`, `CONTROL_MANAGE_ROLES` y `RECORD_CREATE_ROLES` en el backend son las listas de referencia para esas diferencias.

**Alcance por expediente.** Estar en un conjunto de roles no garantiza acceso a cualquier registro. Por ejemplo, Auditoría ve auditorías y riesgos asignados y controles relacionados; evidencias, hallazgos, comentarios y asistente revalidan la visibilidad de la entidad. Una respuesta 404 puede ocultar la existencia de un registro ajeno.

## Flujo de identidad

- El backend verifica el JWT y el estado de la cuenta; las cuentas nuevas entran como Auditor sin aprobación. El alta con contraseña requiere TOTP al primer acceso. El cambio de rol se solicita en **Mi rol y solicitudes** y lo revisa SUPER_ADMIN.
- Con usuarios persistentes, la API exige registrar el login en Supabase antes de emitir la sesión. En demo `memory`, las cuentas son de ejemplo.
- Las claves de Supabase y Azure son de servidor. Ningún valor `VITE_*` debe contener un secreto de servidor.
- El correo universitario o el acceso a Azure DevOps **no** crea automáticamente una cuenta ni una sesión de VERA.

## Cómo revisar un cambio de permisos

1. Lee [roles](../../backend/config/roles.js), [middleware](../../backend/middleware/) y la ruta.
2. Revisa la comprobación por ID y asignación en el controlador o servicio; prueba lectura y escritura permitidas y denegadas.
3. Sincroniza el mensaje y los botones de la interfaz, y documenta la decisión. La [matriz CRUD histórica](https://github.com/VERA-GRC-IRM/VERA/blob/main/docs/permissions/hu11-crud-mapping.md) es contexto, no sustituto del código vigente.

No infieras permiso por el nombre del rol: `DIRECTOR` es de consulta en propuestas y está excluido de la aprobación y de la escritura de riesgos/controles.

## Retención de actividad temporal

En modo `memory`, los registros temporales del servicio de actividad se eliminan al superar siete días. La purga se ejecuta al registrar o consultar actividad y, automáticamente, cada minuto mientras el backend está activo. Se conserva además el límite preexistente de 1,000 eventos. Esta retención afecta solo la copia temporal en memoria: no modifica los logs de salida del proceso ni elimina registros formales.

La bitácora formal de Supabase (`vera_audit_events`, incluidos los eventos `DATABASE` y `APPLICATION`) queda excluida de esta purga y conserva su política vigente de solo inserción/lectura; cualquier plazo legal distinto requiere una decisión y migración separadas.
