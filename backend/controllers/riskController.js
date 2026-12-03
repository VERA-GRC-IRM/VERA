const riskRepository = require("../repositories/riskRepository");
const planningRepository = require("../repositories/planningRepository");
const { evaluateRiskForUser } = require("../services/riskEvaluationService");
const { proposeResponseForUser } = require("../services/riskResponseService");
const { activeUsers, createRiskForUser } = require("../services/riskCreationService");
const { updateCoreForUser, updateOfflineDescriptionForUser } = require("../services/recordEditService");
const { normalizeArea } = require("../utils/normalizeArea");
const { filterByVisibleScope, projectVisibleAuditLinks } = require("../services/recordScopeVisibility");
const riskAuditService = require("../services/riskAuditService");
const controlRepository = require("../repositories/controlRepository");
const { projectVisibleRiskRelations } = require("../services/recordScopeVisibility");
const { summarizeResidualRisk } = require("../config/riskCalculationMethod");

const text = (value) => String(value ?? "").trim();
const listRisks = async (req, res) => {
  const { level, search, area } = req.query;
  const needle = text(search).toLowerCase();
  const [allRisks, allAudits, allControls] = await Promise.all([
    riskRepository.getAll(), planningRepository.getAll(), controlRepository.getAll()
  ]);
  const visibleRelations = await projectVisibleRiskRelations(req.user, allRisks, allControls);
  let risks = visibleRelations.risks;
  let visibleAudits = await filterByVisibleScope(req.user, allAudits);
  if (req.user.role === "AUDITOR") visibleAudits = visibleAudits.filter((audit) =>
    audit.responsibleId === req.user.id);
  risks = projectVisibleAuditLinks(risks, visibleAudits);
  if (["Bajo", "Medio", "Moderado", "Alto", "Crítico"].includes(level)) risks = risks.filter((risk) => risk.level === level);
  if (area) risks = risks.filter((risk) => normalizeArea(risk.area) === normalizeArea(area));
  if (needle) risks = risks.filter((risk) => `${risk.title} ${risk.description} ${risk.area} ${risk.ownerName}`.toLowerCase().includes(needle));
  res.json({ risks: risks.map((risk) => ({ ...risk,
    residualAssessment: summarizeResidualRisk(risk, visibleRelations.controls) })) });
};

const listOwners = async (req, res) => {
  res.json({ owners: (await activeUsers()).map(({ id, name, username, role }) => ({ id, name, username, role })) });
};

const createRisk = async (req, res) => {
  try { return res.status(201).json({ risk: await createRiskForUser(req.user, req.body) }); }
  catch (error) {
    if ([400, 403, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

const updateRisk = async (req, res) => {
  try { return res.json({ risk: await updateCoreForUser(req.user, "RISK", req.params.id, req.body) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

const updateRiskOfflineDescription = async (req, res) => {
  try { return res.json({ risk: await updateOfflineDescriptionForUser(req.user, "RISK", req.params.id, req.body) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

const evaluateRisk = async (req, res) => {
  try { res.json({ risk: await evaluateRiskForUser(req.user, req.params.id, req.body) }); }
  catch (error) { res.status(error.status || 502).json({ message: error.status ? error.message : "No se pudo evaluar el riesgo." }); }
};

const proposeResponse = async (req, res) => {
  try { return res.json({ risk: await proposeResponseForUser(req.user, req.params.id, req.body) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

const auditRisks = async (req, res, next) => {
  try { return res.json({ risks: await riskAuditService.listRisksForAudit(req.user, req.params.auditId) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    return next(error);
  }
};

const createAuditRisk = async (req, res, next) => {
  try {
    if (req.body?.mode === "link") {
      return res.status(201).json({ risk: await riskAuditService.linkRiskToAudit(req.user, req.params.auditId, req.body.riskId, req.body) });
    }
    return res.status(201).json({ risk: await riskAuditService.createRiskForAudit(req.user, req.params.auditId, req.body || {}) });
  } catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    return next(error);
  }
};

const unlinkAuditRisk = async (req, res, next) => {
  try { return res.json({ risk: await riskAuditService.unlinkRiskFromAudit(req.user, req.params.auditId, req.params.riskId) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    return next(error);
  }
};

const updateAuditRisk = async (req, res, next) => {
  try { return res.json({ risk: await riskAuditService.updateRiskForAudit(req.user, req.params.auditId, req.params.riskId, req.body || {}) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    return next(error);
  }
};

const evaluateAuditRisk = async (req, res, next) => {
  try { return res.json({ risk: await riskAuditService.evaluateRiskForAudit(req.user, req.params.auditId, req.params.riskId, req.body || {}) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    return next(error);
  }
};

module.exports = { listRisks, listOwners, createRisk, updateRisk, updateRiskOfflineDescription,
  evaluateRisk, proposeResponse,
  auditRisks, createAuditRisk, updateAuditRisk, unlinkAuditRisk, evaluateAuditRisk };
