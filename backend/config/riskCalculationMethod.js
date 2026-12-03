const crypto = require("node:crypto");

// Versioned project baseline. It is configurable project guidance, not a FEMSA-approved policy.
const METHOD_ID = "vera-5x5-baseline-v1";
const MATRIX_VERSION = "vera-risk-matrix-1.0.0";
const ASSESSMENT_STAGE = "INHERENT";
const LIKELIHOOD_LABELS = Object.freeze([
  "Remota", "Poco probable", "Probable", "Altamente probable", "Inminente"
]);
const IMPACT_LABELS = Object.freeze(["Menor", "Bajo", "Moderado", "Alto", "Crítico"]);
const RISK_LEVELS = Object.freeze(["Bajo", "Moderado", "Alto", "Crítico"]);
const CONTROL_LEVELS = Object.freeze(["Inicial", "Funcional", "Definido", "Gestionado", "Optimizado"]);
const CONTROL_RATING_GUIDANCE = Object.freeze({
  design: Object.freeze([
    Object.freeze({ value: 1, label: "Inicial", description: "Objetivo, responsable o procedimiento del control no están formalizados.", evidenceRequired: "Brecha documentada y riesgo que el control debería atender." }),
    Object.freeze({ value: 2, label: "Funcional", description: "Existe un diseño básico; alcance, responsable o frecuencia aún son parciales.", evidenceRequired: "Procedimiento disponible, responsable y frecuencia prevista." }),
    Object.freeze({ value: 3, label: "Definido", description: "Objetivo, alcance, responsable, frecuencia y tratamiento de excepciones están documentados.", evidenceRequired: "Procedimiento vigente y criterios de operación y escalamiento." }),
    Object.freeze({ value: 4, label: "Gestionado", description: "El diseño incorpora monitoreo, indicadores y tratamiento de excepciones.", evidenceRequired: "Métricas, umbrales, responsables y seguimiento de excepciones." }),
    Object.freeze({ value: 5, label: "Optimizado", description: "El diseño se revisa y mejora con resultados y causas observadas.", evidenceRequired: "Revisiones versionadas y evidencia de mejoras aplicadas." })
  ]),
  effectiveness: Object.freeze([
    Object.freeze({ value: 1, label: "Inicial", description: "No se demuestra ejecución consistente durante el periodo evaluado.", evidenceRequired: "Periodo, muestra revisada y brechas o ejecuciones faltantes." }),
    Object.freeze({ value: 2, label: "Funcional", description: "Hay ejecución, con excepciones frecuentes o resultados inconsistentes.", evidenceRequired: "Muestra, registros de ejecución y excepciones observadas." }),
    Object.freeze({ value: 3, label: "Definido", description: "La muestra opera de acuerdo con el diseño documentado.", evidenceRequired: "Periodo, criterios de muestra, resultados y excepciones." }),
    Object.freeze({ value: 4, label: "Gestionado", description: "Los resultados son consistentes y las excepciones se siguen hasta su resolución.", evidenceRequired: "Muestras del periodo, métricas, excepciones y resolución." }),
    Object.freeze({ value: 5, label: "Optimizado", description: "La ejecución consistente y las mejoras se demuestran en periodos sucesivos.", evidenceRequired: "Resultados longitudinales, revalidación y cambios aplicados." })
  ])
});
const VULNERABILITY_MATRIX = Object.freeze([
  Object.freeze(["Bajo", "Bajo", "Bajo", "Bajo", "Bajo"]),
  Object.freeze(["Moderado", "Moderado", "Bajo", "Bajo", "Bajo"]),
  Object.freeze(["Alto", "Alto", "Moderado", "Moderado", "Moderado"]),
  Object.freeze(["Crítico", "Crítico", "Alto", "Alto", "Alto"])
]);

// Rows and columns are ordered from lowest to highest. Values are kept explicit so
// each result is reviewable and changes require a new matrix version.
const RISK_MATRIX = Object.freeze([
  Object.freeze(["Bajo", "Bajo", "Bajo", "Bajo", "Bajo"]),
  Object.freeze(["Bajo", "Bajo", "Bajo", "Moderado", "Moderado"]),
  Object.freeze(["Bajo", "Bajo", "Moderado", "Alto", "Alto"]),
  Object.freeze(["Bajo", "Moderado", "Alto", "Alto", "Crítico"]),
  Object.freeze(["Bajo", "Moderado", "Alto", "Crítico", "Crítico"])
]);

const CONTROL_LEVEL_MATRIX = Object.freeze(CONTROL_LEVELS.map((design) => Object.freeze(
  CONTROL_LEVELS.map((effectiveness) => CONTROL_LEVELS[Math.min(
    CONTROL_LEVELS.indexOf(design), CONTROL_LEVELS.indexOf(effectiveness)
  )])
)));

const assessmentMethod = Object.freeze({
  id: METHOD_ID,
  name: "Matriz cualitativa VERA 5×5",
  type: "QUALITATIVE",
  stage: ASSESSMENT_STAGE,
  matrixVersion: MATRIX_VERSION,
  likelihood: LIKELIHOOD_LABELS,
  impact: IMPACT_LABELS,
  levels: RISK_LEVELS,
  matrix: RISK_MATRIX,
  controlLevels: CONTROL_LEVELS,
  controlLevelMatrix: CONTROL_LEVEL_MATRIX,
  controlRatings: CONTROL_RATING_GUIDANCE,
  vulnerabilityMatrix: VULNERABILITY_MATRIX,
  approvedEnterprisePolicy: false,
  status: "PROJECT_BASELINE_REQUIRES_OWNER_VALIDATION"
});

const isScaleValue = (value) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 5;
const calculateRisk = (likelihood, impact) => {
  if (!isScaleValue(likelihood) || !isScaleValue(impact)) throw new RangeError("La matriz requiere valores enteros del 1 al 5.");
  return { likelihood: Number(likelihood), impact: Number(impact), score: Number(likelihood) * Number(impact),
    level: RISK_MATRIX[Number(likelihood) - 1][Number(impact) - 1],
    methodId: METHOD_ID, assessmentStage: ASSESSMENT_STAGE, matrixVersion: MATRIX_VERSION };
};

const calculateControlLevel = (designRating, effectivenessRating) => {
  if (!isScaleValue(designRating) || !isScaleValue(effectivenessRating)) throw new RangeError("Diseño y efectividad deben ser valores enteros del 1 al 5.");
  const row = Number(designRating) - 1;
  const column = Number(effectivenessRating) - 1;
  return { designRating: Number(designRating), effectivenessRating: Number(effectivenessRating),
    controlLevel: CONTROL_LEVEL_MATRIX[row][column], matrixVersion: MATRIX_VERSION };
};

const calculateVulnerability = (inherentLevel, controlLevel) => {
  const inherentIndex = RISK_LEVELS.indexOf(inherentLevel);
  const controlIndex = CONTROL_LEVELS.indexOf(controlLevel);
  if (inherentIndex < 0 || controlIndex < 0) throw new RangeError("Selecciona un nivel de riesgo y de control válidos.");
  return { inherentLevel, controlLevel, vulnerability: VULNERABILITY_MATRIX[inherentIndex][controlIndex],
    methodId: METHOD_ID, matrixVersion: MATRIX_VERSION };
};

const upperMedian = (values) => {
  if (!Array.isArray(values) || values.length === 0 || values.some((value) => !RISK_LEVELS.includes(value))) return null;
  const ordered = values.map((value) => RISK_LEVELS.indexOf(value)).sort((a, b) => a - b);
  return RISK_LEVELS[ordered[Math.floor(ordered.length / 2)]];
};

const controlFingerprint = (control) => crypto.createHash("sha256").update(JSON.stringify({
  title: control.title,
  description: control.description,
  type: control.type,
  frequency: control.frequency,
  status: control.status,
  ownerId: control.ownerId,
  orgUnitId: control.orgUnitId,
  riskIds: [...(control.riskIds || [])].sort(),
  effectiveness: control.effectiveness,
  latestEvaluation: (control.evaluations || []).at(-1)?.version || 0,
  latestRating: (control.evaluations || []).at(-1)?.rating ?? control.effectiveness
})).digest("hex");

const inherentVersion = (risk) => {
  const latest = (risk.evaluations || []).at(-1);
  if (!latest || latest.methodId !== METHOD_ID || latest.assessmentStage !== ASSESSMENT_STAGE ||
      latest.matrixVersion !== MATRIX_VERSION) return null;
  return latest.version;
};

const currentPairAssessment = (risk, control, assessment) => Boolean(
  assessment && inherentVersion(risk) !== null &&
  assessment.basedOn?.riskEvaluationVersion === inherentVersion(risk) &&
  assessment.basedOn?.controlFingerprint === controlFingerprint(control) &&
  assessment.basedOn?.methodId === METHOD_ID &&
  assessment.basedOn?.matrixVersion === MATRIX_VERSION
);

const summarizeResidualRisk = (risk, controls) => {
  const related = controls.filter((control) => (control.riskIds || []).includes(risk.id));
  const base = { status: "NOT_ASSESSED", methodId: METHOD_ID, matrixVersion: MATRIX_VERSION,
    inherentLevel: risk.level, residualLevel: null, controlCount: related.length, assessedControlCount: 0,
    vulnerabilities: [] };
  if (inherentVersion(risk) === null) return { ...base, status: related.length ? "INHERENT_ASSESSMENT_REQUIRED" : "NOT_ASSESSED" };
  if (!related.length) return base;
  const pairs = related.map((control) => {
    const history = (control.riskAssessments || []).filter((item) => item.riskId === risk.id);
    const latest = history.at(-1) || null;
    const current = currentPairAssessment(risk, control, latest);
    return { controlId: control.id, controlTitle: control.title,
      status: current ? "CURRENT" : latest ? "REVIEW_REQUIRED" : "ASSESSMENT_REQUIRED",
      latestAssessment: latest, vulnerability: current ? latest.vulnerability : null };
  });
  const assessedControlCount = pairs.filter((pair) => pair.status === "CURRENT").length;
  if (assessedControlCount !== related.length) return { ...base, status: "REVIEW_REQUIRED",
    assessedControlCount, vulnerabilities: pairs };
  return { ...base, status: "CALCULATED", assessedControlCount,
    residualLevel: upperMedian(pairs.map((pair) => pair.vulnerability)), vulnerabilities: pairs };
};

module.exports = { METHOD_ID, MATRIX_VERSION, ASSESSMENT_STAGE, LIKELIHOOD_LABELS,
  IMPACT_LABELS, RISK_LEVELS, CONTROL_LEVELS, CONTROL_RATING_GUIDANCE, RISK_MATRIX, CONTROL_LEVEL_MATRIX, VULNERABILITY_MATRIX,
  assessmentMethod, isScaleValue, calculateRisk, calculateControlLevel, calculateVulnerability, upperMedian,
  controlFingerprint, inherentVersion, currentPairAssessment, summarizeResidualRisk };
