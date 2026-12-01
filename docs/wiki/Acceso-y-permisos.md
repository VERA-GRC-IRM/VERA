# Acceso y permisos

La regla vigente se obtiene de [`backend/config/roles.js`](https://github.com/VERA-GRC-IRM/VERA/blob/main/backend/config/roles.js), la ruta HTTP y las comprobaciones del recurso en el controlador o servicio. La pantalla puede ocultar una acción, pero eso **no autoriza ni protege** la API. Esta tabla resume conjuntos de roles del código; debe revisarse al cambiar una ruta.

| Acción del backend | SUPER_ADMIN | DIRECTOR | GERENTE | AUDITOR | JEFATURA |
| --- | :---: | :---: | :---: | :---: | :---: |
| Consultar usuarios | Sí | Sí | No | No | No |
| Administrar cuentas | Sí | No | No | No | No |
| Crear propuesta | Sí | No | Sí | No | Sí |
| Aprobar, iniciar, cerrar o rechazar propuesta/auditoría | Sí | No | Sí | No | No |
| Eliminar propuesta según reglas de estado | Sí | No | Sí | No | No |
| Administrar riesgos del registro (crear, editar, evaluar o responder) | Sí | No | Sí | No | No |
| Crear, editar, vincular, desvincular o evaluar riesgos dentro de una auditoría asignada | Sí | No | Sí | No | Sí, solo responsable |
| Crear o evaluar controles | Sí | No | Sí | Sí, sobre riesgos propios/asignados | No |

**Alcance por expediente.** Estar en un conjunto de roles no garantiza acceso a cualquier registro. Por ejemplo, Auditoría ve auditorías y riesgos asignados y controles relacionados; evidencias, hallazgos, comentarios y asistente revalidan la visibilidad de la entidad. Una respuesta 404 puede ocultar la existencia de un registro ajeno.

El Auditor responsable puede gestionar los riesgos vinculados a su auditoría asignada, pero no crear ni administrar riesgos del registro general. El backend comprueba tanto el rol como la asignación del expediente.

## Flujo de identidad

- El backend verifica el JWT y el estado de la cuenta; las cuentas nuevas entran como Auditor sin aprobación. El alta con contraseña requiere TOTP al primer acceso. El cambio de rol se solicita en **Mi rol y solicitudes** y lo revisa SUPER_ADMIN.
- Con usuarios persistentes, la API exige registrar el login en Supabase antes de emitir la sesión. En demo `memory`, las cuentas son de ejemplo.
- Las claves de Supabase y Azure son de servidor. Ningún valor `VITE_*` debe contener un secreto de servidor.
- El correo universitario o el acceso a Azure DevOps **no** crea automáticamente una cuenta ni una sesión de VERA.

## Cómo revisar un cambio de permisos

1. Lee [roles](https://github.com/VERA-GRC-IRM/VERA/blob/main/backend/config/roles.js), [middleware](https://github.com/VERA-GRC-IRM/VERA/tree/main/backend/middleware) y la ruta.
2. Revisa la comprobación por ID y asignación en el controlador o servicio; prueba lectura y escritura permitidas y denegadas.
3. Sincroniza el mensaje y los botones de la interfaz, y documenta la decisión. La [matriz CRUD histórica](https://github.com/VERA-GRC-IRM/VERA/blob/main/docs/permissions/hu11-crud-mapping.md) es contexto, no sustituto del código vigente.

No infieras permiso por el nombre del rol: la configuración actual excluye expresamente a `DIRECTOR` de la aprobación de propuestas y de la escritura de riesgos/controles.
