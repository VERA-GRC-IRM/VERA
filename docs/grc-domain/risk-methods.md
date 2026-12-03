# Metodologías de evaluación: línea base versionada

El método histórico es `legacy-3x3-v1`: probabilidad e impacto ordinales de 1 a 3, producto numérico y niveles Bajo (1–2), Medio (3–4) y Alto (5–9). Es la matriz histórica de VERA; **no** se presenta como política aprobada de FEMSA, estimación monetaria ni medida de riesgo residual. Se conserva para lectura y reevaluación compatible.

Cada nueva evaluación conserva `methodId` y `assessmentStage`. En este método, el único estadio permitido es `UNSPECIFIED`; solicitar `INHERENT`, `RESIDUAL` o `TARGET` produce error. Los registros anteriores, que no tienen esos campos, se interpretan como `legacy-3x3-v1` y `UNSPECIFIED` en el código de lectura sin reescribir la base. Un método futuro no debe recalcular evaluaciones históricas ni comparar sus puntuaciones como si pertenecieran a una escala común.

El incremento HU-Vera-060 agrega `vera-5x5-baseline-v1` (`vera-risk-matrix-1.0.0`) para evaluaciones de riesgo inherente y controles. Es una línea base configurable del proyecto, no una política FEMSA aprobada. `approvedEnterprisePolicy` permanece en `false`; antes de adoptarla institucionalmente, el responsable de riesgos debe validar horizontes, definiciones, umbrales, evidencia, incertidumbre, autoridad de aprobación y fixtures de referencia. No se reescriben los registros ni las calificaciones históricas: un cambio de metodología solo ocurre mediante una nueva evaluación con método y etapa explícitos.

## Línea base 5×5, controles y residual

La escala de probabilidad, de menor a mayor, es Remota, Poco probable, Probable, Altamente probable e Inminente. La escala de impacto es Menor, Bajo, Moderado, Alto y Crítico. El nivel inherente se consulta en una tabla 5×5 explícita y versionada en `backend/config/riskCalculationMethod.js`; `score = probabilidad × impacto` se conserva como índice ordinal auxiliar (1–25), no como pérdida ni cantidad monetaria. Cada registro y evento conserva `methodId`, `assessmentStage`, `matrixVersion`, valores, nivel, persona, fecha y justificación.

| Probabilidad \\ Impacto | Menor | Bajo | Moderado | Alto | Crítico |
| --- | --- | --- | --- | --- | --- |
| Remota | Bajo | Bajo | Bajo | Bajo | Bajo |
| Poco probable | Bajo | Bajo | Bajo | Moderado | Moderado |
| Probable | Bajo | Bajo | Moderado | Alto | Alto |
| Altamente probable | Bajo | Moderado | Alto | Alto | Crítico |
| Inminente | Bajo | Moderado | Alto | Crítico | Crítico |

Por cada vínculo riesgo-control se evalúan por separado diseño y efectividad observada, en una escala ordinal de Inicial a Optimizado. El nivel del control es el menor de ambos: una operación favorable no eleva un diseño débil. La vulnerabilidad se consulta en una segunda tabla explícita: fila = nivel inherente (Bajo, Moderado, Alto, Crítico); columna = nivel de control (Inicial, Funcional, Definido, Gestionado, Optimizado).

| Diseño \\ Efectividad | Inicial | Funcional | Definido | Gestionado | Optimizado |
| --- | --- | --- | --- | --- | --- |
| Inicial | Inicial | Inicial | Inicial | Inicial | Inicial |
| Funcional | Inicial | Funcional | Funcional | Funcional | Funcional |
| Definido | Inicial | Funcional | Definido | Definido | Definido |
| Gestionado | Inicial | Funcional | Definido | Gestionado | Gestionado |
| Optimizado | Inicial | Funcional | Definido | Gestionado | Optimizado |

Las calificaciones tienen anclas y evidencia mínima; el formulario muestra la definición al elegir cada valor.

| Nivel | Diseño del control | Evidencia mínima de diseño | Efectividad observada | Evidencia mínima de efectividad |
| --- | --- | --- | --- | --- |
| Inicial | Objetivo, responsable o procedimiento no están formalizados. | Brecha documentada y riesgo que debería atender. | No se demuestra ejecución consistente. | Periodo, muestra y ejecuciones faltantes o brechas. |
| Funcional | Diseño básico con alcance, responsable o frecuencia parcial. | Procedimiento disponible, responsable y frecuencia prevista. | Se ejecuta con excepciones frecuentes o resultados inconsistentes. | Muestra, registros de ejecución y excepciones. |
| Definido | Objetivo, alcance, responsable, frecuencia y excepciones documentados. | Procedimiento vigente y criterios de operación/escalamiento. | La muestra opera conforme al diseño. | Periodo, criterios de muestra, resultados y excepciones. |
| Gestionado | Diseño con monitoreo, indicadores y tratamiento de excepciones. | Métricas, umbrales, responsables y seguimiento. | Resultados consistentes; excepciones seguidas hasta su resolución. | Muestras del periodo, métricas, excepciones y resolución. |
| Optimizado | Diseño revisado y mejorado con resultados y causas observadas. | Revisiones versionadas y mejoras aplicadas. | Ejecución consistente y mejora demostradas en periodos sucesivos. | Resultados longitudinales, revalidación y cambios aplicados. |

| Riesgo inherente \\ Control | Inicial | Funcional | Definido | Gestionado | Optimizado |
| --- | --- | --- | --- | --- | --- |
| Bajo | Bajo | Bajo | Bajo | Bajo | Bajo |
| Moderado | Moderado | Moderado | Bajo | Bajo | Bajo |
| Alto | Alto | Alto | Moderado | Moderado | Moderado |
| Crítico | Crítico | Crítico | Alto | Alto | Alto |

Esta tabla es una decisión configurable de VERA y una línea base conservadora pendiente de validación; no se presenta como fórmula exigida por ISO 31000, COSO o NIST, ni como una conversión estadística o monetaria. Un usuario con permiso puede registrar una excepción mediante una categoría controlada y un motivo obligatorio; el resultado calculado, la excepción, la evidencia, la persona, fecha y versión quedan en el historial y la bitácora.

### Referencias de diseño

NIST SP 800-30 Rev. 1 indica que las organizaciones definen sus modelos de riesgo y seleccionan o adaptan escalas a su contexto; ISO 31000 ofrece principios y directrices para contextualizar la gestión de riesgos. Estas referencias orientan la estructura y la documentación, pero no aprueban ni prescriben las matrices de VERA. Por eso el método se identifica como línea base configurable y requiere validación del responsable antes de adoptarse como política institucional: [NIST SP 800-30 Rev. 1](https://csrc.nist.gov/pubs/sp/800/30/r1/final), [ISO 31000:2018](https://www.iso.org/standard/31000).

Las cinco categorías de diseño y efectividad tienen descripciones y evidencia mínima esperada servidas por el catálogo del método (`controlRatings`). La interfaz muestra la guía al seleccionar cada calificación. Toda valoración exige documentar evidencia, periodo o muestra; la excepción usa una categoría controlada y motivo separado. Estas anclas mejoran la consistencia entre evaluadores, pero no sustituyen un protocolo de muestreo aprobado.

El residual agregado del riesgo es la **mediana ordinal superior** de las vulnerabilidades vigentes de sus controles (para una cantidad par se toma la categoría central superior, conservadora). No se promedian números ordinales. Sin controles, el estado es `NOT_ASSESSED`; si falta una evaluación vigente para cualquiera de los vínculos, se informa `REVIEW_REQUIRED` y no se publica un nivel residual agregado. Si cambia la evaluación inherente, el vínculo o la configuración/valoración vigente del control, las evaluaciones relacionadas quedan marcadas para revisión en lugar de reutilizarse como actuales. Cada evaluación por vínculo conserva historial, actor, fecha, evidencia, versión del método y las versiones de riesgo y control de las que depende.

La tabla y el agregador son decisiones configurables de VERA, no valores dictados por ISO 31000, COSO o NIST. Los marcos requieren que la organización defina criterios apropiados al contexto y documente su método; no prescriben una matriz 5×5 o una fórmula de reducción residual universal. La línea base deberá sustituirse por una revisión aprobada por el dueño de metodología, conservando las revisiones previas.

## Laboratorio de matrices cualitativas

`POST /api/risks/methods/preview` permite a `SUPER_ADMIN` revisar una definición **no aprobada y no persistida**. El cuerpo incluye `method` con `name`, `version`, listas ordenadas `likelihood`, `impact` y `levels`, y una `matrix` completa. Las filas siguen la probabilidad y las columnas el impacto. Cada celda contiene un nivel exacto de `levels`. La validación rechaza celdas ausentes, niveles desconocidos, duplicados en ejes y matrices en las que la severidad baja al aumentar una dimensión.

La solicitud exige `stage` (`INHERENT`, `RESIDUAL` o `TARGET`), índices de probabilidad e impacto comenzando en 1 y `assumptionNote`. Para `RESIDUAL` requiere también `controlEvidenceNote`; para `TARGET`, `treatmentAssumption`. Esas notas son supuestos del usuario: la API **no comprueba evidencia**, no mide eficacia de controles, no persiste una evaluación y no cambia un riesgo existente. La respuesta no produce una cifra monetaria ni suma categorías ordinales; informa `approvedEnterprisePolicy: false`, `persisted: false` y `controlsEvaluatedBySystem: false`.

Ejemplo sintético mínimo:

```json
{
  "method": {
    "name": "Matriz para deliberación",
    "version": "draft-1",
    "likelihood": ["Rara", "Frecuente"],
    "impact": ["Menor", "Grave"],
    "levels": ["Bajo", "Alto"],
    "matrix": [["Bajo", "Alto"], ["Alto", "Alto"]]
  },
  "stage": "INHERENT",
  "likelihoodIndex": 2,
  "impactIndex": 1,
  "assumptionNote": "Ejemplo sintético sin aprobación empresarial"
}
```

## Catálogo privado de borradores

La vista **Métodos de evaluación** (`/metodos-riesgo`) permite a `SUPER_ADMIN` crear una matriz cualitativa y guardar nuevas revisiones con versión y motivo. El formulario exige completar cada celda y la API conserva cada revisión como un registro separado e inmutable. Se puede consultar el historial y simular casos inherentes, residuales u objetivo; las notas sobre controles y tratamiento son declaraciones del usuario, no comprobaciones automáticas. Otros roles no consultan los borradores. `GET /api/risks/methods` expone la matriz histórica y la línea base 5×5 con `approvedEnterprisePolicy: false`.

La API de borradores usa `GET/POST /api/risks/methods/drafts` y `GET/POST /api/risks/methods/drafts/:id/revisions`. Todos los registros guardados tienen `status: DRAFT`, `approvedEnterprisePolicy: false` y `availableForAssessment: false`. La API de evaluación de riesgos **rechaza** esos IDs: crear un borrador o ejecutar una simulación no cambia registros anteriores, no aprueba una política y no calcula riesgo residual real.

En producción, aplica `20261025020000_create_risk_methods.sql` al proyecto correcto y luego configura `VERA_RISK_METHOD_STORE=supabase` solo en el backend. La tabla privada solo concede lectura e inserción a la clave de servicio, con revisión única y restricciones para impedir que un borrador aparezca como activo. El modo `memory` permite demostraciones locales, pero sus borradores desaparecen al reiniciar. No se precarga ninguna escala atribuida a FEMSA. La línea base 5×5 ya se puede usar en nuevas evaluaciones de VERA; antes de declararla política institucional deben aprobarse su responsable, vigencia, horizontes, criterios de evidencia y casos de aceptación.
