const riskRepository = require("../repositories/riskRepository");
const userRepository = require("../repositories/userRepository");
const planningRepository = require("../repositories/planningRepository");
const { logActivity } = require("./auditLogger");
const { USER_STATUS } = require("../config/accountRules");
const { RISK_CONTROL_MANAGE_ROLES } = require("../config/roles");
const { parseAssessment } = require("./riskEvaluationService");
const { assertWritableRecordScope, assertWritableRiskAuditLink } = require("./recordWriteScopeService");
const { scopeForNewRecord } = require("./recordCreationScopeService");
const { UNAVAILABLE_RECORD } = require("./recordScopeVisibility");
const riskLibraryService = require("./riskLibraryService");
const { resolveReferencesForUnit } = require("./businessContextService");

const text = (value) => String(value ?? "").trim();
const errorFor = (message, status) => { const error = new Error(message); error.status = status; return error; };
const activeUsers = async () => (await userRepository.getAll())
  .filter((user) => user.status === USER_STATUS.ACTIVE);

const resolveTemplateReference = async (input) => {
  const templateId = text(input?.templateId);
  const requestedRevision = input?.templateRevision;
  if (!templateId && (requestedRevision == null || requestedRevision === "")) return null;
  const revision = Number(requestedRevision);
  if (!templateId || !Number.isSafeInteger(revision) || revision < 1) {
    throw errorFor("Selecciona una versión válida de la biblioteca de riesgos.", 400);
  }
  if (process.env.VERA_RISK_CONTROL_STORE === "supabase" &&
      process.env.VERA_RISK_LIBRARY_STORE !== "supabase") {
    throw errorFor("La biblioteca debe tener persistencia activa para vincular una plantilla con este riesgo.", 409);
  }
  const revisions = await riskLibraryService.listTemplateRevisions(templateId)
    .catch((cause) => {
      if (cause.status === 404) throw errorFor("La plantilla seleccionada ya no está disponible.", 400);
      throw cause;
    });
  const template = revisions.find((item) => item.revision === revision && item.status === "PUBLISHED");
  if (!template) throw errorFor("La versión seleccionada no está publicada.", 400);
  return { templateId, revision, title: template.title, categoryId: template.categoryId };
};

const parseCore = async (body) => {
  const title = text(body.title);
  const description = text(body.description);
  const area = text(body.area);
  const category = text(body.category);
  const causes = text(body.causes);
  const consequences = text(body.consequences);
  const responsePlan = text(body.responsePlan);
  const ownerId = Number(body.ownerId);
  const owner = (await activeUsers()).find((user) => user.id === ownerId);
  const linkedAuditId = text(body.linkedAuditId);
  if (title.length < 3 || title.length > 140) return { error: "El nombre debe tener entre 3 y 140 caracteres." };
  if (description.length < 10 || description.length > 2000) {
    return { error: "La descripción debe tener entre 10 y 2,000 caracteres." };
  }
  if (!area || area.length > 100) return { error: "El área es obligatoria y admite hasta 100 caracteres." };
  if (category.length > 100) return { error: "La categoría admite hasta 100 caracteres." };
  if (causes.length > 2000 || consequences.length > 2000) {
    return { error: "Las causas y consecuencias admiten hasta 2,000 caracteres." };
  }
  if (!owner) return { error: "Selecciona una persona responsable con cuenta activa." };
  if (responsePlan.length > 2000) return { error: "El plan de respuesta admite hasta 2,000 caracteres." };
  if (linkedAuditId && !await planningRepository.findById(linkedAuditId)) {
    return { error: "La auditoría relacionada no existe." };
  }
  return { data: { title, description, area, category, causes, consequences, ownerId: owner.id,
    ownerName: owner.name, responsePlan, linkedAuditId: linkedAuditId || null } };
};

const createRiskForUser = async (user, input, operationId = null, options = {}) => {
  const currentUser = await userRepository.findById(user.id);
  if (currentUser?.status !== USER_STATUS.ACTIVE || currentUser.role !== user.role) {
    throw errorFor("Cambió tu acceso. Inicia sesión de nuevo.", 409);
  }
  if (!RISK_CONTROL_MANAGE_ROLES.includes(user.role) && !(options.auditId && user.role === "AUDITOR")) {
    throw errorFor("Tu rol no puede registrar riesgos.", 403);
  }
  if (operationId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(operationId)) {
    throw errorFor("La operación no es válida.", 400);
  }
  if (operationId) {
    const existing = (await riskRepository.getAll()).find((item) => item.aiOperationId === operationId);
    if (existing) {
      if (existing.createdBy?.id !== user.id) throw errorFor(UNAVAILABLE_RECORD, 404);
      await assertWritableRecordScope(user, existing);
      await assertWritableRiskAuditLink(user, existing);
      return existing;
    }
  }
  const core = await parseCore(input);
  if (core.error) throw core.error === "La auditoría relacionada no existe."
    ? errorFor(UNAVAILABLE_RECORD, 404) : errorFor(core.error, 400);
  const audit = core.data.linkedAuditId ? await planningRepository.findById(core.data.linkedAuditId) : null;
  if (core.data.linkedAuditId && !audit) throw errorFor(UNAVAILABLE_RECORD, 404);
  if (audit) await assertWritableRecordScope(user, audit);
  const orgUnitId = await scopeForNewRecord(user, input.orgUnitId, audit ? [audit] : []);
  const templateReference = await resolveTemplateReference(input);
  const businessContextReferences = await resolveReferencesForUnit(user, input.businessContextReferences, orgUnitId);
  const scopedData = { ...core.data, orgUnitId,
    ...(templateReference ? { templateReference } : {}),
    ...(businessContextReferences ? { businessContextReferences } : {}) };
  await assertWritableRiskAuditLink(user, scopedData);
  const assessment = parseAssessment(input);
  if (assessment.error) throw errorFor(assessment.error, 400);
  if (await riskRepository.findDuplicate(scopedData)) {
    throw errorFor("Ya existe un riesgo con el mismo nombre y área.", 409);
  }
  const risk = await riskRepository.create({ ...scopedData, ...assessment.data,
    ...(operationId ? { aiOperationId: operationId } : {}),
    createdBy: { id: user.id, name: user.username } });
  await logActivity({ actor: user, action: "RISK_REGISTERED",
    details: { riskId: risk.id, title: risk.title, level: risk.level, score: risk.score,
      methodId: risk.methodId, assessmentStage: risk.assessmentStage, matrixVersion: risk.matrixVersion } });
  return risk;
};

module.exports = { activeUsers, parseCore, createRiskForUser };
