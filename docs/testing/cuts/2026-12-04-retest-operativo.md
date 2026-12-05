# Retest de accesibilidad, navegadores y carga · 4 de diciembre de 2026

Seguimiento de la [validación operativa inicial](2026-12-04-validacion-operativa.md). El corte académico conserva su matriz original de 80 casos.

## Accesibilidad

La revisión dirigida aprobó **30/30** comprobaciones entre Chromium, Chrome, Edge, Firefox, Chromium móvil y Chromium tablet. En Edge se comprobó además el contraste del tutorial en Claro, Oscuro, Contraste y FEMSA.

- El enlace de marca toma su nombre del texto visible en acceso y registro. Los botones «Sí» y «No» del asistente incluyen esas palabras en sus nombres accesibles.
- El rótulo del tutorial usa el color de texto de acento del tema. La prueba abre el tutorial y revisa contraste en el diálogo.
- La consulta de Evidencias tiene un diálogo con estilos propios y ancho ajustado a la ventana. Se probó el recorrido de consulta y la ausencia de desbordamiento a 390 px.
- Queda abierta la revisión con lector de pantalla, zoom real y dispositivos físicos. [#132](https://github.com/VERA-GRC-IRM/VERA/issues/132)

## Navegadores

Se actualizaron simulaciones y selectores de planificación, auditorías, riesgos, asistente, reportes y modo sin conexión para que comprueben las rutas y los controles vigentes. La matriz conserva sus seis perfiles. La actualización del service worker y la prueba entre dos versiones usan sus respectivas configuraciones con compilaciones de producción. [Navegadores #300](https://github.com/VERA-GRC-IRM/VERA/issues/300)

La matriz general ahora prueba el sitio compilado para que el *service worker* esté activo. La [corrida dedicada al modo sin conexión](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47483803811) aprobó **33/33** en Chromium. La [actualización entre dos versiones compiladas](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47483801353) conservó el borrador cifrado y aprobó **1/1**.

En la [primera corrida sobre el sitio compilado](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47482793787) se identificaron dos problemas de navegación. El panel podía olvidar la posición de lectura si los indicadores aún estaban cargando al volver. Algunos diálogos en móvil perdían su estilo al entrar directamente a la página. El panel recupera la posición cuando los datos están disponibles y los diálogos cargan su estilo compartido desde cualquier ruta.

## Resultado final de la matriz

**PASS.** 804 aprobadas, 0 fallidas, 0 inestables y 0 sin ejecutar en el commit `c6a2f17`. [Corrida y artefactos](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47483738655) · [Datos estructurados](2026-12-04-retest-operativo.json)

| Perfil | Aprobadas | Fallidas | Inestables | Sin ejecutar |
| --- | ---: | ---: | ---: | ---: |
| Chromium escritorio | 134 | 0 | 0 | 0 |
| Firefox | 134 | 0 | 0 | 0 |
| Chrome | 134 | 0 | 0 | 0 |
| Edge | 134 | 0 | 0 | 0 |
| Chromium móvil | 134 | 0 | 0 | 0 |
| Chromium tablet | 134 | 0 | 0 | 0 |

## Carga en staging efímero

**PASS.** El runner de GitHub Actions levantó la API de VERA y Supabase local con migraciones del repositorio. Sembró 250 cuentas sintéticas, 100 auditorías y 100 riesgos. Verificó el rechazo sin sesión y el acceso autorizado antes de que k6 iniciara. El límite global de solicitudes siguió activo.

| Cohorte de aperturas del panel | Respuestas correctas | p95 | Límite |
| --- | ---: | ---: | ---: |
| 150 sesiones | 150/150 | 300.71 ms | 1 500 ms |
| 250 sesiones | 250/250 | 888 ms | 1 500 ms |

Hubo cero errores y cero HTTP 429 en las 400 solicitudes. Cada sesión hizo una lectura por cohorte. Quedan pendientes el perfil sostenido en staging representativo, el tiempo de carga de la página completa y la validación con infraestructura externa. El resultado anterior de rampas sostenidas y una IP se conserva. [Corrida de carga](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47481857404) · [Artefacto k6](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47481857404/artifacts/15916591886) · [Seguimiento #130](https://github.com/VERA-GRC-IRM/VERA/issues/130)

En los primeros intentos, GitHub rechazó la versión anterior de la acción de k6 y después el preparador de datos incluyó el mensaje de `INSERT` entre los identificadores de cuenta. Se usó la versión autorizada en el repositorio y se separó el resultado de PostgreSQL de ese mensaje antes de repetir. [Validación de la acción](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47481561956) · [Preparación de datos](https://github.com/VERA-GRC-IRM/VERA/actions/runs/47481639035)

La recomendación del portafolio sigue siendo demostración controlada. La aceptación de producción conserva sus propios requisitos de evidencia. [#113](https://github.com/VERA-GRC-IRM/VERA/issues/113)
