const controlRepository = require("../repositories/controlRepository");
const riskRepository = require("../repositories/riskRepository");
const { CONTROL_MANAGE_ROLES } = require("../config/roles");
const { METHOD_ID, MATRIX_VERSION, ASSESSMENT_STAGE, calculateControlLevel,
  calculateVulnerability, RISK_LEVELS, controlFingerprint, inherentVersion } = require("../config/riskCalculationMethod");
const { assertWritableControlScope, assertWritableRecordScope } = require("./recordWriteScopeService");
const { logActivity } = require("./auditLogger");
const { UNAVAILABLE_RECORD } = require("./recordScopeVisibility");

const errorFor = (message, status) => Object.assign(new Error(message), { status });
const parseAssessment = (body, risk) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Envía una evaluación válida." };
  const designRating = Number(body.designRating);
  const effectivenessRating = Number(body.effectivenessRating);
  const note = String(body.note ?? "").trim();
  const overrideReason = String(body.overrideReason ?? "").trim();
  const overrideVulnerability = body.overrideVulnerability === undefined || body.overrideVulnerability === ""
    ? null : String(body.overrideVulnerability);
  if (![designRating, effectivenessRating].every((value) =>
    Number.isInteger(value) && value >= 1 && value <= 5)) {
    return { error: "Diseño y efectividad observada deben ser valores enteros del 1 al 5." };
  }
  if (note.length < 20 || note.length > 2000) return { error: "Documenta la evidencia, periodo o muestra en al menos 20 caracteres (máximo 2,000)." };
  if (overrideReason.length > 1000) return { error: "El motivo de excepción admite hasta 1,000 caracteres." };
  if (overrideVulnerability && !RISK_LEVELS.includes(overrideVulnerability)) {
    return { error: "Selecciona una categoría válida para la excepción." };
  }
  if (overrideVulnerability && overrideReason.length < 10) return { error: "La excepción requiere un motivo de al menos 10 caracteres." };
  if (!overrideVulnerability && overrideReason) return { error: "Selecciona una categoría de excepción para registrar su motivo." };
  const control = calculateControlLevel(designRating, effectivenessRating);
  const vulnerability = calculateVulnerability(risk.level, control.controlLevel);
  return { data: { ...control, inherentLevel: risk.level,
    calculatedVulnerability: vulnerability.vulnerability,
    vulnerability: overrideVulnerability || vulnerability.vulnerability,
    overrideVulnerability,
    methodId: METHOD_ID, assessmentStage: "RESIDUAL_CONTROL_VULNERABILITY",
    matrixVersion: MATRIX_VERSION, note, overrideReason: overrideReason || null } };
};

const assessRiskControlPairForUser = async (user, controlId, riskId, body) => {
  if (!CONTROL_MANAGE_ROLES.includes(user.role)) throw errorFor("Tu rol no puede evaluar controles.", 403);
  if (typeof controlId !== "string" || !controlId.trim() || controlId.length > 100 ||
      typeof riskId !== "string" || !riskId.trim() || riskId.length > 100) {
    throw errorFor("Selecciona una relación riesgo-control válida.", 400);
  }
  const [control, risk] = await Promise.all([
    controlRepository.findById(controlId), riskRepository.findById(riskId)
  ]);
  if (!control || !risk || !(control.riskIds || []).includes(riskId)) throw errorFor(UNAVAILABLE_RECORD, 404);
  await assertWritableControlScope(user, control);
  await assertWritableRecordScope(user, risk);
  if (risk.methodId !== METHOD_ID || risk.assessmentStage !== ASSESSMENT_STAGE || inherentVersion(risk) === null) {
    throw errorFor("Registra primero una evaluación inherente con la metodología VERA 5×5 para este riesgo.", 409);
  }
  if (body?.expectedStorageVersion !== undefined && Number(body.expectedStorageVersion) !== control.storageVersion) {
    throw errorFor("El control cambió mientras evaluabas el vínculo. Actualiza y vuelve a intentar.", 409);
  }
  if (body?.expectedUpdatedAt !== undefined && body.expectedUpdatedAt !== (control.updatedAt || null)) {
    throw errorFor("El control cambió mientras evaluabas el vínculo. Actualiza y vuelve a intentar.", 409);
  }
  const parsed = parseAssessment(body, risk);
  if (parsed.error) throw errorFor(parsed.error, 400);
  const assessedAt = new Date().toISOString();
  const assessment = { ...parsed.data, riskId, assessedAt,
    version: (control.riskAssessments || []).filter((item) => item.riskId === riskId).length + 1,
    assessedBy: { id: user.id, name: user.username, role: user.role },
    basedOn: { riskEvaluationVersion: inherentVersion(risk), controlFingerprint: controlFingerprint(control),
      methodId: METHOD_ID, matrixVersion: MATRIX_VERSION } };
  const updated = await controlRepository.assessRiskPair(controlId, assessment, control.storageVersion);
  if (!updated) throw errorFor(UNAVAILABLE_RECORD, 404);
  await logActivity({ actor: user, action: "RISK_CONTROL_PAIR_ASSESSED", details: {
    riskId, controlId, vulnerability: assessment.vulnerability,
    calculatedVulnerability: assessment.calculatedVulnerability,
    overrideVulnerability: assessment.overrideVulnerability,
    overrideReason: assessment.overrideReason,
    controlLevel: assessment.controlLevel, methodId: METHOD_ID,
    matrixVersion: MATRIX_VERSION, version: assessment.version } });
  return { control: updated, assessment };
};

module.exports = { parseAssessment, assessRiskControlPairForUser };
