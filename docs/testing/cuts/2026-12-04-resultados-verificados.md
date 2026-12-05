# Evidencia verificada del corte de calidad · 4 de diciembre de 2026

SHA evaluado: [39894bb585f0e5ba6ddb50a38403c6a548364833](https://github.com/VERA-GRC-IRM/VERA/commit/39894bb585f0e5ba6ddb50a38403c6a548364833).
Fuente primaria: [corrida Software quality, Node.js 22](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47201228197) y [job con el log de subpruebas](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47201228197/job/144593104618).

El [anexo de validación operativa](2026-12-04-validacion-operativa.md) agrega resultados posteriores de roles, persistencia, carga, restauración y accesibilidad con sus entornos y casos relacionados.

Los 78 casos originales conservan sus identificadores. Se añaden TC-79 y TC-80 solamente al portafolio para RF-15 y RF-34.
PASS identifica la comprobación automatizada en el alcance descrito. Parcial identifica una observación que cubre solo parte del caso. Los números de subprueba corresponden a la salida TAP del backend dentro de ese job.

Se localizaron **62 subpruebas distintas**. La tabla aporta un registro persistente del cotejo con la salida original. Los artefactos y logs de Actions tienen su propia retención.

| Caso | Resultado sustentado | Subpruebas TAP | Observación |
| --- | --- | --- | --- |
| TC-01 | PASS en su alcance | [#167](#tap-167) | El registro respondió 409 con un correo ya registrado, incluso si la cuenta estaba deshabilitada. |
| TC-02 | Parcial | [#167](#tap-167), [#305](#tap-305) | Se comprobó la cuenta deshabilitada y la invalidación de sesión. Queda el recorrido para una cuenta eliminada. |
| TC-03 | PASS en su alcance | [#169](#tap-169) | Con credenciales válidas regresó una sesión firmada y se registró el método de acceso. |
| TC-04 | PASS en su alcance | [#170](#tap-170) | La cuenta inexistente recibió HTTP 401. |
| TC-05 | PASS en su alcance | [#170](#tap-170) | La cuenta deshabilitada recibió HTTP 403. |
| TC-06 | PASS en su alcance | [#170](#tap-170) | Al quinto fallo respondió 429 con Retry-After. La siguiente solicitud seguía bloqueada. |
| TC-07 | Parcial | [#160](#tap-160) | La actividad enlazó registros visibles en API. Falta el salto desde la creación hasta el panel en navegador. |
| TC-08 | Sin ejecución localizada | — | El smoke del PR revisó teclado dentro del panel. No encontramos una ejecución de navegación general del menú para el corte. [Smoke UI](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47200900833/job/144591925832) |
| TC-09 | Parcial | [#184](#tap-184), [#305](#tap-305) | Se comprobó acceso autenticado y revocación al deshabilitar una cuenta. Falta comprobar el cierre voluntario de sesión de punta a punta. |
| TC-10 | Parcial | [#241](#tap-241), [#245](#tap-245) | Se creó y aprobó una propuesta y se inició la auditoría en API. Falta el recorrido de captura completa en interfaz. |
| TC-11 | Parcial | [#250](#tap-250) | El parser rechazó campos obligatorios ausentes en la propuesta. Falta comprobar el mensaje en pantalla. |
| TC-12 | Parcial | [#250](#tap-250) | Se rechazaron catálogos, fechas y auditores inactivos. Falta repetir la captura en interfaz. |
| TC-13 | PASS en su alcance | [#155](#tap-155), [#157](#tap-157) | La edición guardó cambios permitidos por estado y dejó historial. |
| TC-14 | PASS en su alcance | [#156](#tap-156) | El endpoint rechazó una edición vacía con HTTP 400. |
| TC-15 | Parcial | [#185](#tap-185), [#245](#tap-245) | Se verificaron transiciones y datos del panel por separado. Falta observar el reflejo al cambiar el estado en pantalla. |
| TC-16 | Parcial | [#186](#tap-186), [#276](#tap-276) | Se comprobaron el registro del riesgo y el resumen por registros relacionados. Falta enlazar ambas observaciones en UI. |
| TC-17 | PASS en su alcance | [#276](#tap-276) | El registro aceptó las entradas válidas y rechazó entradas inválidas en el escenario de HU-14. |
| TC-18 | PASS en su alcance | [#203](#tap-203) | El flujo de prueba cargó, vinculó y firmó la descarga. Storage fue simulado. |
| TC-19 | PASS en su alcance | [#203](#tap-203) | La carga que superó el límite del escenario recibió HTTP 413. |
| TC-20 | PASS en su alcance | [#231](#tap-231), [#235](#tap-235) | El evento generó avisos para el destinatario autorizado con enlace al registro en la suite API. |
| TC-21 | Parcial | [#230](#tap-230), [#288](#tap-288) | Se comprobó lectura individual y persistencia en el adaptador simulado. Hay una prueba histórica de lectura entre sesiones. [Aceptación histórica](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/testing/production-acceptance-2026-10-21.md) |
| TC-22 | PASS en su alcance | [#164](#tap-164), [#166](#tap-166) | La API combinó estado, año y riesgo. Rechazó filtros inválidos. |
| TC-23 | PASS en su alcance | [#164](#tap-164) | La búsqueda encontró el título sin depender de los acentos. |
| TC-24 | Parcial | [#164](#tap-164), [#165](#tap-165) | Hay evidencia de búsqueda y alcance por asignación. Falta aislar y registrar la salida vacía para esta combinación de búsqueda. |
| TC-25 | Parcial | [#252](#tap-252) | Un filtro sin coincidencias generó un reporte vacío. Falta el caso de filtro vacío en el buscador de auditorías. |
| TC-26 | PASS en su alcance | [#251](#tap-251), [#255](#tap-255), [#256](#tap-256) | El reporte conservó las relaciones visibles y generó CSV, Excel y PDF en las pruebas asociadas. [P448](https://github.com/VERA-GRC-IRM/VERA/pull/448) |
| TC-27 | PASS en su alcance | [#251](#tap-251), [#252](#tap-252), [#253](#tap-253) | Se conservaron filtros y alcance de la sesión en el reporte. La prueba de apertura real del archivo queda en #408. [I408](https://github.com/VERA-GRC-IRM/VERA/issues/408) |
| TC-28 | PASS en su alcance | [#252](#tap-252) | El CSV sin coincidencias conservó sus encabezados y no incluyó filas. |
| TC-29 | Parcial | [#189](#tap-189), [#246](#tap-246), [#304](#tap-304) | Las pruebas distinguen navegación, visibilidad y administración de usuarios. Falta la matriz completa por módulo y sesión. |
| TC-30 | PASS en su alcance | [#158](#tap-158), [#245](#tap-245) | La auditoría llegó a cierre en el recorrido de API. El caso de edición posterior rechazó el cambio. |
| TC-31 | Bloqueado | — | Guion k6 disponible; la corrida base de 150 usuarios requiere staging y datos de ensayo aprobados. [I130](https://github.com/VERA-GRC-IRM/VERA/issues/130) · [k6](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/performance/dashboard-load.js) |
| TC-32 | Bloqueado | — | No hay corrida representativa de 250 usuarios que acredite el umbral de respuesta. [I130](https://github.com/VERA-GRC-IRM/VERA/issues/130) · [k6](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/performance/dashboard-load.js) |
| TC-33 | FAIL histórico | — | La matriz general más reciente enlazada falló en un SHA anterior. El smoke del PR #448 pasó 2/2 en Chromium. [E2E histórico](https://github.com/VERA-GRC-IRM/VERA/actions/runs/43792339710) · [Smoke UI](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47200900833/job/144591925832) · [I300](https://github.com/VERA-GRC-IRM/VERA/issues/300) |
| TC-34 | Sin ejecución localizada | — | No encontramos un resultado para el comportamiento esperado en un navegador no compatible. [I300](https://github.com/VERA-GRC-IRM/VERA/issues/300) |
| TC-35 | Parcial | — | El smoke del PR corrió en Chromium. Falta comprobar tablet y orientación en esta revisión. [Smoke UI](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47200900833/job/144591925832) · [I132](https://github.com/VERA-GRC-IRM/VERA/issues/132) |
| TC-36 | PASS en su alcance | [#223](#tap-223) | Se aceptó una contraseña que cumple la validación vigente del backend. |
| TC-37 | Parcial | — | El smoke del PR confirma escritorio únicamente. Faltan dispositivos reales en esta revisión. [Smoke UI](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47200900833/job/144591925832) · [I132](https://github.com/VERA-GRC-IRM/VERA/issues/132) |
| TC-38 | Parcial | [#3](#tap-3), [#223](#tap-223), [#224](#tap-224) | Se verifican reglas de cuenta y política de registro gestionado. El mínimo y las condiciones dependen del flujo. Falta un único dictamen frente a la ERS. |
| TC-39 | PASS en su alcance | [#304](#tap-304), [#305](#tap-305) | Solo el administrador autorizado cambió roles; deshabilitar la cuenta invalidó su sesión. |
| TC-40 | Parcial | [#184](#tap-184), [#188](#tap-188), [#189](#tap-189) | La API entregó indicadores y restricciones por rol. Falta dictamen visual completo de gráficas y controles del panel. |
| TC-41 | Parcial | [#184](#tap-184) | La suite ejercitó consultas del panel y su alcance. Falta un resultado individual de los recuentos para los cuatro trimestres. |
| TC-42 | Parcial | [#187](#tap-187), [#237](#tap-237) | Se excluyeron expedientes sin asignar de métricas y pendientes. Falta verificar el listado activo completo en pantalla. |
| TC-43 | Parcial | [#186](#tap-186), [#188](#tap-188) | El backend calculó el resumen 5×5 para riesgos vigentes. Falta revisar la visualización de la matriz con esa revisión. |
| TC-44 | PASS en su alcance | [#276](#tap-276), [#277](#tap-277) | Se registró un riesgo válido en una auditoría y se verificó el alcance por asignación. |
| TC-45 | PASS en su alcance | [#262](#tap-262), [#274](#tap-274), [#275](#tap-275), [#276](#tap-276) | Las pruebas comprobaron categorías de las matrices y límites. Se distingue el método histórico de la matriz 5×5. |
| TC-46 | PASS en su alcance | [#178](#tap-178) | El control se vinculó al riesgo válido y conservó su evaluación. |
| TC-47 | PASS en su alcance | [#209](#tap-209), [#210](#tap-210) | El hallazgo conservó la relación con control, riesgo y auditoría. Se rechazó la apertura para una evaluación efectiva. |
| TC-48 | PASS en su alcance | [#208](#tap-208) | El plan guardó avance, evidencia, comentario y solicitud de validación. |
| TC-49 | Parcial | [#208](#tap-208) | El plan se ejercitó en API. Falta un resultado separado para todas las combinaciones de fecha y responsable requeridas. |
| TC-50 | PASS en su alcance | [#212](#tap-212), [#213](#tap-213) | El cierre exigió plan completo y registró actor y fecha. Al rechazarlo con motivo regresó a abierto. |
| TC-51 | PASS en su alcance | [#155](#tap-155), [#248](#tap-248) | El historial registró edición y eventos de ciclo con su autor y fecha en API. |
| TC-52 | PASS en su alcance | [#248](#tap-248) | Se registró un comentario en el historial contextual con autor y hora. |
| TC-53 | PASS en su alcance | [#251](#tap-251), [#256](#tap-256) | El reporte combinado incluyó relaciones autorizadas. Se verificó el contenido de la salida PDF. |
| TC-54 | Parcial | [#241](#tap-241), [#250](#tap-250) | La propuesta pudo crearse y se validaron sus campos. Falta un dictamen único de cada campo requerido por RF-31. |
| TC-55 | PASS en su alcance | [#241](#tap-241), [#243](#tap-243) | La propuesta pasó a aprobada por un rol autorizado. Jefatura pudo crearla, con aprobación reservada. |
| TC-56 | PASS en su alcance | [#244](#tap-244) | Rechazar exigió motivo, registró la decisión y dejó la propuesta en estado terminal. |
| TC-57 | Parcial | — | El smoke se ejecutó usando HTTPS. No hay una prueba protocolar del mínimo TLS 1.2 para ese corte. [Smoke](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47467528202) |
| TC-58 | Parcial | [#246](#tap-246), [#304](#tap-304) | Se comprobó el rechazo de Planificación para Auditor y de gestión de usuarios sin permisos en API. Falta una batería completa de URL directas. [P442](https://github.com/VERA-GRC-IRM/VERA/pull/442) · [I127](https://github.com/VERA-GRC-IRM/VERA/issues/127) |
| TC-59 | PASS en su alcance | [#159](#tap-159), [#169](#tap-169), [#248](#tap-248) | Se registraron acceso y cambios en la muestra automatizada. El historial incluyó autor y marca de tiempo. |
| TC-60 | Bloqueado | — | No hubo prueba cronometrada con personas nuevas sin capacitación previa. [Plan](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/testing/test-plan.md) |
| TC-61 | Bloqueado | — | El smoke fue puntual. Falta una ventana de monitoreo mensual para evaluar 99.5 %. [Smoke](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47467528202) · [I113](https://github.com/VERA-GRC-IRM/VERA/issues/113) |
| TC-62 | Parcial | — | El restore sintético del ensayo local pasó. Falta restaurar una copia real y medir si se recupera en cuatro horas. [Supabase](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47201228319) · [I131](https://github.com/VERA-GRC-IRM/VERA/issues/131) |
| TC-63 | Bloqueado | — | Falta un entorno representativo y una corrida con crecimiento de usuarios al 300 %. [I130](https://github.com/VERA-GRC-IRM/VERA/issues/130) |
| TC-64 | Bloqueado | — | No se hizo un ensayo de escalamiento horizontal con tráfico en curso. [I130](https://github.com/VERA-GRC-IRM/VERA/issues/130) |
| TC-65 | Bloqueado | — | No encontramos dictamen de privacidad formal para el entorno corporativo del alcance. [Readiness](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/testing/quality-readiness.md) |
| TC-66 | Parcial | [#161](#tap-161), [#162](#tap-162), [#163](#tap-163) | La prueba retira actividad temporal y conserva la bitácora formal. Falta validar retención exigida y evidencia en ambiente real. [Supabase](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47201228319) · [I129](https://github.com/VERA-GRC-IRM/VERA/issues/129) |
| TC-67 | Parcial | [#184](#tap-184) | La API se comprobó en CI. Falta una medición de carga del panel completo en un entorno representativo. [k6](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/performance/dashboard-load.js) · [I130](https://github.com/VERA-GRC-IRM/VERA/issues/130) |
| TC-68 | Parcial | — | El benchmark registrado produjo 100 páginas en 1 085 ms con datos sintéticos. Queda medir la consulta y descarga completas. [Reportes](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/rf29-reportes-exportacion.md) · [PDF bench](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/backend/scripts/benchmark-portfolio-pdf.js) |
| TC-69 | PASS en su alcance | [#171](#tap-171), [#299](#tap-299), [#300](#tap-300) | El enrolamiento exigió código fresco. También se rechazaron códigos mal formados y se conservaron enrolamientos previos. |
| TC-70 | Parcial | — | Axe aprobó en el alcance del Panel de Portafolio de Chromium. Falta revisión manual y cobertura del resto de pantallas. [Smoke UI](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47200900833/job/144591925832) · [I132](https://github.com/VERA-GRC-IRM/VERA/issues/132) |
| TC-71 | Sin ejecución localizada | — | No encontramos una ejecución con inventario de todas las pantallas y textos en español. [Plan](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/testing/test-plan.md) |
| TC-72 | Parcial | — | El retest de login en Chromium pasó 6/6 en el PR #400. Falta recorrer mensajes de error de otros módulos en el corte. [P400](https://github.com/VERA-GRC-IRM/VERA/pull/400) · [Login test](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/frontend/e2e/login.spec.js) |
| TC-73 | Sin ejecución localizada | — | No se encontró notificación ejecutada 48 horas antes de un mantenimiento. [Plan](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/testing/test-plan.md) |
| TC-74 | Bloqueado | — | El ensayo restauró datos sintéticos. No hay verificación del calendario de copias automáticas en el destino real. [I131](https://github.com/VERA-GRC-IRM/VERA/issues/131) |
| TC-75 | Bloqueado | — | La suite de carga privada pasó con una muestra pequeña. Falta una prueba de volumen representativo. [Archivo test](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/backend/tests/evidenceFiles.integration.test.js) · [I374](https://github.com/VERA-GRC-IRM/VERA/issues/374) |
| TC-76 | Parcial | [#175](#tap-175), [#176](#tap-176), [#177](#tap-177) | Los conectores CSV, JSON y Excel sintéticos se probaron. Falta incorporar una fuente externa real y comprobar el impacto arquitectónico. [Microsoft](https://github.com/VERA-GRC-IRM/VERA/actions/runs/43299177587) · [I405](https://github.com/VERA-GRC-IRM/VERA/issues/405) |
| TC-77 | Bloqueado | — | Falta verificar aviso y consentimiento en el recorrido completo y documentar su revisión de privacidad. [Readiness](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/testing/quality-readiness.md) |
| TC-78 | Bloqueado | — | No encontramos una revisión de conformidad con la evidencia y la aprobación necesarias. [Plan](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/testing/test-plan.md) |
| TC-79 | PASS en su alcance | [#155](#tap-155), [#156](#tap-156), [#157](#tap-157), [#158](#tap-158) | Se reasignó un auditor activo y se guardó responsibleId. Se rechazó responsable inexistente y edición por Director. [I127](https://github.com/VERA-GRC-IRM/VERA/issues/127) · [Permisos](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/product/role-access-review.md) |
| TC-80 | Parcial | [#165](#tap-165), [#242](#tap-242), [#243](#tap-243), [#246](#tap-246), [#277](#tap-277), [#304](#tap-304) | Se comprobó visibilidad por asignación, funciones de Jefatura, separación de aprobación y acceso de Director/Super Admin. Falta la matriz de los cinco roles de punta a punta. [Permisos](https://github.com/VERA-GRC-IRM/VERA/blob/39894bb585f0e5ba6ddb50a38403c6a548364833/docs/product/role-access-review.md) · [I127](https://github.com/VERA-GRC-IRM/VERA/issues/127) · [P442](https://github.com/VERA-GRC-IRM/VERA/pull/442) |

## Resultados del backend en el log del corte

### TAP 3
PASS · password validation requires uppercase, lowercase, and digits
### TAP 155
PASS · HU-12: se edita una auditoría aprobada, se recalcula el riesgo y queda en el historial
### TAP 156
PASS · HU-12: en una auditoría aprobada no se puede cambiar título, área ni quitar el trimestre
### TAP 157
PASS · HU-12: una auditoría en curso solo permite cambiar objetivo, responsable y fecha de fin
### TAP 158
PASS · HU-12: no se editan auditorías cerradas y Director no puede editar
### TAP 159
PASS · RNF-04: access log query is restricted and filters a specific test event
### TAP 160
PASS · recent audit activity is available to authenticated users and links visible audit records
### TAP 161
PASS · temporary in-memory activity older than seven days is purged
### TAP 162
PASS · memory activity is automatically purged after seven days
### TAP 163
PASS · Supabase formal audit storage does not schedule temporary purging
### TAP 164
PASS · HU-26: buscar por título sin acentos y combinar estado, año y riesgo
### TAP 165
PASS · HU-26: el auditor solo encuentra expedientes asignados
### TAP 166
PASS · HU-26: requiere sesión y rechaza filtros inválidos
### TAP 167
PASS · RF-01: direct registration accepts any email, assigns AUDITOR and requires authenticator setup
### TAP 169
PASS · RF-03/RNF-04: successful login returns a signed session and records its method
### TAP 170
PASS · RF-03/RF-04: invalid and inactive accounts are denied; five failures lock the client
### TAP 171
PASS · RNF-16: a user enrolls in TOTP and must verify a fresh code before receiving a session
### TAP 175
PASS · CSV connector previews, publishes once and records file provenance without overwriting
### TAP 176
PASS · JSON connector rejects unknown units, repeated codes and malformed templates before writing
### TAP 177
PASS · Excel connector validates the template, previews and publishes only for Super Admin
### TAP 178
PASS · HU-15: controls link to valid risks, retain effectiveness evaluations and respect audit scope
### TAP 184
PASS · HU-07: dashboard data is authenticated and scoped according to the user's role
### TAP 185
PASS · HU-07/HU-09: el panel toma hallazgos reales del expediente asignado
### TAP 186
PASS · dashboard risk summary is based on linked risk records, not proposal probability and impact
### TAP 187
PASS · auditor dashboard metrics and pending items exclude unassigned records
### TAP 188
PASS · dashboard classifies current 5x5 inherent risks and calculates residual risk only from a current control assessment
### TAP 189
PASS · roles receive distinct copy and quick-action permissions
### TAP 203
PASS · HU-16: carga archivo privado, vincula metadatos y firma descarga autorizada
### TAP 208
PASS · HU-21: plan de hallazgo conserva avance, comentario, evidencia y solicitud de validación
### TAP 209
PASS · HU-15: un hallazgo conserva control, riesgo, auditoría y versión de evaluación
### TAP 210
PASS · HU-15: no abre hallazgo con evaluación efectiva
### TAP 212
PASS · RF-23: el hallazgo cierra solo tras completar su plan y registra actor y fecha
### TAP 213
PASS · RF-23: rechazar cierre exige motivo y devuelve el hallazgo a abierto
### TAP 223
PASS · new passwords are normalized and must meet the length and identity rules
### TAP 224
PASS · password screening rejects exposed secrets and fails closed when unavailable
### TAP 230
PASS · HU-17: la lectura es individual y la tarea sigue pendiente hasta resolverla
### TAP 231
PASS · HU-17: hallazgo y evidencia reales llegan al dueño visible y enlazan al registro
### TAP 235
PASS · HU-17: assignments, decisions, findings and evidence target only their owner
### TAP 237
PASS · HU-17: in-app pending inbox is derived from proposal states and scoped to each role
### TAP 241
PASS · HU-22: create, edit, validate duplicate and approve an audit proposal
### TAP 242
PASS · HU-22: only authorized roles can create proposals and anonymous users cannot query them
### TAP 243
PASS · HU-11: jefatura proposes and edits own work; approval and deletion remain separated
### TAP 244
PASS · HU-23: rejection requires a reason, records the decision and makes the proposal terminal
### TAP 245
PASS · HU-09: risk is derived from probability and impact; approved audits follow start and close transitions
### TAP 246
PASS · HU-056: el Auditor no abre el tablero de Planificación y los demás roles conservan su acceso
### TAP 248
PASS · HU-18: contextual history shows proposal lifecycle events and comments with author and timestamp
### TAP 250
PASS · proposal parser rejects missing fields, invalid catalogs, dates and inactive auditors
### TAP 251
PASS · RF-29: report includes linked facts and filtered CSV with UTF-8 headings
### TAP 252
PASS · RF-29: auditor sees only assigned records; empty and invalid filters are explicit
### TAP 253
PASS · HU-27: unit filter uses stored assignment and hours reject invalid input
### TAP 255
PASS · RF-29: Excel keeps text as text and neutralizes spreadsheet formulas
### TAP 256
PASS · HU-27: the paginated PDF keeps Spanish accents and every linked record
### TAP 262
PASS · HU-Vera-060: versioned 5x5 matrix returns explicit inherent categories
### TAP 274
PASS · risk matrix classifies each valid probability and impact combination
### TAP 275
PASS · risk score category boundaries are stable
### TAP 276
PASS · HU-14: risk registration validates fields, calculates level and retains evaluation history
### TAP 277
PASS · HU-14: auditors only see risks assigned to them; active managers can manage the register
### TAP 288
PASS · HU-17: Supabase separa lecturas por usuario y conserva cambios
### TAP 299
PASS · existing base32 enrollment and v12 TOTP code remain valid after the v13 migration
### TAP 300
PASS · malformed TOTP input is denied without throwing
### TAP 304
PASS · RF-02/RF-30: account listings and role changes enforce administrator boundaries
### TAP 305
PASS · RF-02/RF-03: disabling an account immediately invalidates its existing session

## Cobertura de sentencias, medición complementaria

**84.02 % (10 353 de 12 322)** con Istanbul (nyc 17.1.0). Windows, Node.js 22.23.5, dependencias fijadas del backend, 308/308 pruebas aprobadas.
Esta verificación local se hizo sobre una copia del mismo SHA para dar una medida de sentencias. La medición oficial de CI usa cobertura nativa de Node y conserva sus propios denominadores.

| Métrica | Cubiertas | Total | Porcentaje |
| --- | ---: | ---: | ---: |
| Sentencias | 10353 | 12322 | 84.02 % |
| Líneas | 8941 | 10137 | 88.2 % |
| Ramas | 6633 | 9159 | 72.42 % |
| Funciones | 1834 | 1990 | 92.16 % |

Para repetirlo, preparar una copia completa del SHA evaluado y ejecutar en el directorio del backend:

~~~powershell
npm ci --no-audit --no-fund
npx --yes --package=node@22.23.5 --package=nyc@17.1.0 -c 'node -v && nyc --reporter=json-summary --report-dir=quality-rubric-istanbul node --test'
~~~

La primera preparación local parcial omitía el archivo vercel.json de la raíz y falló en los casos de ruteo. Se completó el contexto con los archivos fijados al SHA y se repitió la suite. El comando de arriba parte de una copia completa.
[Herramienta de instrumentación](https://github.com/istanbuljs/nyc)


## Pendientes de validación

[Cierre de aceptación](https://github.com/VERA-GRC-IRM/VERA/issues/113) · [Matriz general de navegadores](https://github.com/VERA-GRC-IRM/VERA/issues/300) · [Carga](https://github.com/VERA-GRC-IRM/VERA/issues/130) · [Restauración](https://github.com/VERA-GRC-IRM/VERA/issues/131) · [Accesibilidad manual](https://github.com/VERA-GRC-IRM/VERA/issues/132)
