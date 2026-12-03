const controlRepository = require("../repositories/controlRepository");
const riskRepository = require("../repositories/riskRepository");
const { projectVisibleRiskRelations } = require("../services/recordScopeVisibility");
const { withResult, evaluateControlForUser } = require("../services/controlEvaluationService");
const { currentPairAssessment } = require("../config/riskCalculationMethod");
const { assessRiskControlPairForUser } = require("../services/riskControlPairAssessmentService");
const { createControlForUser } = require("../services/controlCreationService");
const { updateCoreForUser, updateOfflineDescriptionForUser } = require("../services/recordEditService");

const visibleControls = async (req) => {
  const [risks, controls] = await Promise.all([riskRepository.getAll(), controlRepository.getAll()]);
  return (await projectVisibleRiskRelations(req.user, risks, controls)).controls;
};

const listControls = async (req, res) => {
  const [allRisks, allControls] = await Promise.all([riskRepository.getAll(), controlRepository.getAll()]);
  const visible = await projectVisibleRiskRelations(req.user, allRisks, allControls);
  const visibleRiskIds = new Set(visible.risks.map((risk) => risk.id));
  const risksById = new Map(visible.risks.map((risk) => [risk.id, risk]));
  return res.json({ controls: visible.controls.map((control) => withResult({
    ...control,
    riskIds: (control.riskIds || []).filter((id) => visibleRiskIds.has(id)),
    riskAssessments: (control.riskAssessments || []).filter((item) => visibleRiskIds.has(item.riskId))
      .map((item) => ({ ...item, isCurrent: currentPairAssessment(risksById.get(item.riskId), control, item) }))
  })) });
};

const createControl = async (req, res) => {
  try { return res.status(201).json({ control: await createControlForUser(req.user, req.body) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

const updateControl = async (req, res) => {
  try { return res.json({ control: withResult(await updateCoreForUser(req.user, "CONTROL",
    req.params.id, req.body, { expectedStorageVersion: req.body?.expectedStorageVersion })) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

const updateControlOfflineDescription = async (req, res) => {
  try { return res.json({ control: withResult(await updateOfflineDescriptionForUser(req.user, "CONTROL", req.params.id, req.body)) }); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

const evaluateControl = async (req, res) => {
  try { return res.json({ control: await evaluateControlForUser(req.user, req.params.id, req.body) }); }
  catch (error) { return res.status(error.status || 502).json({ message: error.status ? error.message : "No se pudo evaluar el control." }); }
};

const assessControlRiskPair = async (req, res) => {
  try { return res.json(await assessRiskControlPairForUser(req.user, req.params.id, req.params.riskId, req.body)); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ message: error.message });
    throw error;
  }
};

module.exports = { listControls, createControl, updateControl, updateControlOfflineDescription,
  evaluateControl, assessControlRiskPair };
