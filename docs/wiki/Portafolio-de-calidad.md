# Software Quality Portfolio

El portafolio reúne la estrategia de pruebas, la matriz de trazabilidad, los resultados de ejecución, los defectos y sus retests, la automatización, las métricas y la recomendación de entrega.

| Para consultar | Enlace | Qué encontrarás |
| --- | --- | --- |
| Entrega del equipo | [Abrir el PDF del 4 de diciembre de 2026](https://vera-grc-irm.github.io/VERA/cuts/vera-software-quality-portfolio-2026-12-04.pdf) | Corte fijo del [commit `39894bb`](https://github.com/VERA-GRC-IRM/VERA/commit/39894bb585f0e5ba6ddb50a38403c6a548364833). El anexo conserva los 78 casos originales y agrega dos para RF-15 y RF-34. Distingue resultados de pruebas y aceptación en producción. |
| Evidencia por caso | [Cotejo de resultados](https://github.com/VERA-GRC-IRM/VERA/blob/main/docs/testing/cuts/2026-12-04-resultados-verificados.md) | Nombres de las pruebas ejecutadas y medición complementaria de cobertura de sentencias sobre el mismo SHA. |
| Estado actual | [Métricas y evidencia vigentes](https://vera-grc-irm.github.io/VERA/#metricas-vigentes) | Resultados de backend y frontend, cobertura, IA sintética, trazabilidad y tiempos de la corrida para el SHA actual de main. |
| Datos y corridas | [JSON](https://vera-grc-irm.github.io/VERA/status.json) · [Bitácora](https://vera-grc-irm.github.io/VERA/status.md) · [GitHub Actions](https://github.com/VERA-GRC-IRM/VERA/actions/workflows/quality.yml) | Snapshots con fecha, estado y enlaces a Summary, logs y artefactos de la corrida. |
| Validación operativa | [Resultados del 4 de diciembre](https://github.com/VERA-GRC-IRM/VERA/blob/main/docs/testing/cuts/2026-12-04-validacion-operativa.md) · [Seguimiento #113](https://github.com/VERA-GRC-IRM/VERA/issues/113) | Roles en Preview y Supabase local, retest de persistencia y restauración, fallo de carga y hallazgos de accesibilidad. El seguimiento conserva los pendientes de producción. |
| Retest de accesibilidad y carga | [Correcciones y resultados](https://github.com/VERA-GRC-IRM/VERA/blob/main/docs/testing/cuts/2026-12-04-retest-operativo.md) | Acceso, tutorial y Evidencias en navegador. Aperturas concurrentes de 150 y 250 sesiones en staging efímero. |

En el corte de la entrega, la recomendación fue **liberación condicionada para demostración controlada** con datos sintéticos. Para una revisión posterior usa el portal y confirma que el SHA de la corrida coincide con el commit que quieres evaluar. Las pruebas y la cobertura de CI describen el alcance que se ejecutó.

El PDF es la versión pública del corte. Quien necesite la portada académica o los documentos internos de especificación puede consultarlos en la entrega del equipo.
