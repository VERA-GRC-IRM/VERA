const riskRepository = require("../repositories/riskRepository");
const { RISK_CONTROL_MANAGE_ROLES } = require("../config/roles");
const { classifyRisk } = require("../config/riskRules");
const { LEGACY_RISK_METHOD_ID, UNSPECIFIED_STAGE } = require("../config/riskMethods");
const { METHOD_ID, MATRIX_VERSION, ASSESSMENT_STAGE, assessmentMethod, calculateRisk } = require("../config/riskCalculationMethod");
const { logActivity } = require("./auditLogger");
const { assertWritableRecordScope } = require("./recordWriteScopeService");

const errorFor = (message, status) => { const error = new Error(message); error.status = status; return error; };
const parseAssessment = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Envía una evaluación válida." };
  }
  const methodId = body.methodId || LEGACY_RISK_METHOD_ID;
  if (![LEGACY_RISK_METHOD_ID, METHOD_ID].includes(methodId)) {
    return { error: "La metodología solicitada no está habilitada." };
  }
  const assessmentStage = body.assessmentStage || (methodId === METHOD_ID ? ASSESSMENT_STAGE : UNSPECIFIED_STAGE);
  if (methodId === METHOD_ID && assessmentStage !== ASSESSMENT_STAGE) {
    return { error: "Esta versión 5×5 solo evalúa riesgo inherente. El riesgo residual se determina por evaluaciones de controles." };
  }
  if (methodId === LEGACY_RISK_METHOD_ID && assessmentStage !== UNSPECIFIED_STAGE) {
    return { error: "La metodología histórica 3×3 no distingue etapas inherentes, residuales u objetivo." };
  }
  const likelihood = Number(body.likelihood);
  const impact = Number(body.impact);
  const note = String(body.note ?? "").trim();
  const scale = methodId === METHOD_ID ? [1, 2, 3, 4, 5] : [1, 2, 3];
  if (!scale.includes(likelihood) || !scale.includes(impact)) {
    return { error: `La probabilidad y el impacto deben ser valores enteros de 1 a ${scale.length}.` };
  }
  if (note.length < 10 || note.length > 1000) {
    return { error: "La justificación debe tener entre 10 y 1,000 caracteres." };
  }
  if (methodId === METHOD_ID) {
    const result = calculateRisk(likelihood, impact);
    return { data: { ...result, note, matrixVersion: MATRIX_VERSION } };
  }
  const score = likelihood * impact;
  return { data: { likelihood, impact, score, level: classifyRisk(score), note,
    methodId: LEGACY_RISK_METHOD_ID, assessmentStage: UNSPECIFIED_STAGE } };
};

const evaluateRiskForUser = async (user, id, body, expectedVersion, options = {}) => {
  if (!RISK_CONTROL_MANAGE_ROLES.includes(user.role) && !(options.auditId && user.role === "AUDITOR")) {
    throw errorFor("Tu rol no puede evaluar riesgos.", 403);
  }
  if (typeof id !== "string" || !id.trim() || id.length > 80) throw errorFor("Selecciona un riesgo válido.", 400);
  const current = await riskRepository.findById(id);
  if (!current) throw errorFor("Riesgo no encontrado.", 404);
  await assertWritableRecordScope(user, current);
  const assessment = parseAssessment(body);
  if (assessment.error) throw errorFor(assessment.error, 400);
  if (expectedVersion !== undefined && current.storageVersion !== expectedVersion) {
    throw errorFor("El riesgo cambió desde la vista previa. Revísalo de nuevo.", 409);
  }
  await assertWritableRecordScope(user, current);
  const risk = await riskRepository.evaluate(current.id, {
    ...assessment.data, assessedBy: { id: user.id, name: user.username }
  }, current.storageVersion);
  await logActivity({ actor: user, action: "RISK_EVALUATED",
    details: { riskId: risk.id, title: risk.title, level: risk.level,
      score: risk.score, methodId: risk.methodId, assessmentStage: risk.assessmentStage,
      matrixVersion: risk.matrixVersion, evaluationVersion: risk.evaluations.length } });
  return risk;
};

module.exports = { parseAssessment, evaluateRiskForUser, assessmentMethod };
