const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET ||= "risk-calculation-integration-test-secret-32-characters";
const app = require("../server");
const { startTestServer } = require("./helpers/testServer");

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
const json = (token, method = "GET", body) => ({
  method,
  headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {})
});
const riskBody = (title, overrides = {}) => ({ title, description: "La interrupción del proceso puede afectar la continuidad del servicio.",
  area: "Operaciones", ownerId: 5, likelihood: 3, impact: 4,
  note: "La evaluación se sustenta en incidentes y evidencia de operación disponible.",
  methodId: "vera-5x5-baseline-v1", assessmentStage: "INHERENT", ...overrides });
const pairBody = (overrides = {}) => ({ designRating: 2, effectivenessRating: 5,
  note: "La muestra evidencia una revisión definida y excepciones tratadas oportunamente.", ...overrides });

test("HU-Vera-060: risk-control pair evaluations persist, explain, aggregate and become stale safely", async (context) => {
  const baseUrl = await startTestServer(context, app);
  const manager = tokenFor(3);
  const director = tokenFor(2);
  const marker = Date.now();

  const methodsResponse = await fetch(`${baseUrl}/api/risks/methods`, json(manager));
  assert.equal(methodsResponse.status, 200);
  const baselineMethod = (await methodsResponse.json()).methods.find((method) => method.id === "vera-5x5-baseline-v1");
  assert.equal(baselineMethod.approvedEnterprisePolicy, false);
  assert.equal(baselineMethod.vulnerabilityMatrix.length, 4);
  assert.equal(baselineMethod.controlLevelMatrix.length, 5);
  assert.equal(baselineMethod.controlRatings.effectiveness[4].evidenceRequired.length > 0, true);

  const invalidStage = await fetch(`${baseUrl}/api/risks`, json(manager, "POST", riskBody(`HU-060 etapa inválida ${marker}`, {
    assessmentStage: "RESIDUAL"
  })));
  assert.equal(invalidStage.status, 400);

  const created = await fetch(`${baseUrl}/api/risks`, json(manager, "POST", riskBody(`HU-060 riesgo ${marker}`)));
  assert.equal(created.status, 201);
  let risk = (await created.json()).risk;
  assert.equal(risk.score, 12);
  assert.equal(risk.level, "Alto");
  assert.equal(risk.methodId, "vera-5x5-baseline-v1");
  assert.equal(risk.assessmentStage, "INHERENT");
  assert.ok(risk.evaluations[0].matrixVersion);

  const createControl = async (title) => {
    const response = await fetch(`${baseUrl}/api/controls`, json(manager, "POST", {
      title, description: "Una revisión independiente documenta los casos y sus excepciones.",
      type: "DETECTIVE", frequency: "Monthly", ownerId: 3, riskIds: [risk.id], rating: 4,
      note: "La evaluación inicial refleja evidencia disponible para la operación del control."
    }));
    assert.equal(response.status, 201);
    return (await response.json()).control;
  };
  const controlOne = await createControl(`HU-060 control uno ${marker}`);
  const evaluatePair = (control, body) => fetch(`${baseUrl}/api/controls/${control.id}/risks/${risk.id}/assessment`,
    json(manager, "POST", { expectedStorageVersion: control.storageVersion, expectedUpdatedAt: control.updatedAt || null, ...body }));

  const firstPair = await evaluatePair(controlOne, pairBody());
  assert.equal(firstPair.status, 200);
  const firstAssessment = (await firstPair.json()).assessment;
  assert.equal(firstAssessment.controlLevel, "Funcional");
  assert.equal(firstAssessment.calculatedVulnerability, "Alto");
  assert.equal(firstAssessment.vulnerability, "Alto");
  assert.equal(firstAssessment.version, 1);
  assert.equal(firstAssessment.assessedBy.id, 3);
  assert.ok(firstAssessment.assessedAt);
  assert.ok(firstAssessment.basedOn.controlFingerprint);

  const secondControl = await createControl(`HU-060 control dos ${marker}`);
  let listedRisks = await fetch(`${baseUrl}/api/risks`, json(manager));
  let residual = (await listedRisks.json()).risks.find((item) => item.id === risk.id).residualAssessment;
  assert.equal(residual.status, "REVIEW_REQUIRED");
  assert.equal(residual.assessedControlCount, 1);
  assert.equal(residual.controlCount, 2);

  assert.equal((await evaluatePair(secondControl, pairBody({ designRating: 6 }))).status, 400);
  assert.equal((await evaluatePair(secondControl, pairBody({ note: "muy breve" }))).status, 400);
  assert.equal((await evaluatePair(secondControl, pairBody({ overrideVulnerability: "No aplica",
    overrideReason: "La evidencia contextual justifica registrar una excepción." }))).status, 400);
  assert.equal((await evaluatePair(secondControl, pairBody({ overrideVulnerability: "Moderado",
    overrideReason: "corto" }))).status, 400);
  assert.equal((await evaluatePair(secondControl, pairBody({ overrideReason: "Motivo sin categoría seleccionada." }))).status, 400);
  assert.equal((await evaluatePair(secondControl, pairBody({ overrideReason: "x".repeat(1001) }))).status, 400);
  assert.equal((await evaluatePair(secondControl, pairBody({ expectedStorageVersion: secondControl.storageVersion + 1 }))).status, 409);
  assert.equal((await evaluatePair(secondControl, pairBody({ expectedUpdatedAt: "2000-01-01T00:00:00.000Z" }))).status, 409);
  const invalidControlId = await fetch(`${baseUrl}/api/controls/${"c".repeat(101)}/risks/${risk.id}/assessment`,
    json(manager, "POST", pairBody()));
  assert.equal(invalidControlId.status, 400);
  assert.equal((await fetch(`${baseUrl}/api/controls/${secondControl.id}/risks/${risk.id}/assessment`,
    json(manager, "POST", []))).status, 400);

  const invalidOverride = await evaluatePair(secondControl, pairBody({ overrideVulnerability: "Moderado" }));
  assert.equal(invalidOverride.status, 400);
  const validOverride = await evaluatePair(secondControl, pairBody({ overrideVulnerability: "Moderado",
    overrideReason: "La evidencia contextual justifica reportar una categoría diferente al resultado calculado." }));
  assert.equal(validOverride.status, 200);
  const secondAssessment = (await validOverride.json()).assessment;
  assert.equal(secondAssessment.calculatedVulnerability, "Alto");
  assert.equal(secondAssessment.vulnerability, "Moderado");
  assert.equal(secondAssessment.overrideReason.length > 10, true);
  const assessmentEvents = await fetch(`${baseUrl}/api/audit?action=RISK_CONTROL_PAIR_ASSESSED`, json(tokenFor(1)));
  assert.equal(assessmentEvents.status, 200);
  assert.equal((await assessmentEvents.json()).entries[0].details.overrideReason, secondAssessment.overrideReason);
  listedRisks = await fetch(`${baseUrl}/api/risks`, json(manager));
  residual = (await listedRisks.json()).risks.find((item) => item.id === risk.id).residualAssessment;
  assert.equal(residual.status, "CALCULATED");
  assert.equal(residual.residualLevel, "Alto"); // Upper ordinal median for two control vulnerabilities.

  const listedControls = await fetch(`${baseUrl}/api/controls`, json(manager));
  const visibleControls = (await listedControls.json()).controls;
  assert.equal(visibleControls.find((item) => item.id === controlOne.id).riskAssessments[0].isCurrent, true);
  assert.equal((await fetch(`${baseUrl}/api/controls/${controlOne.id}/risks/${risk.id}/assessment`, json(director, "POST", pairBody()))).status, 403);
  assert.equal((await fetch(`${baseUrl}/api/controls/${controlOne.id}/risks/RSK-unknown/assessment`, json(manager, "POST", pairBody()))).status, 404);

  const legacy = await fetch(`${baseUrl}/api/risks`, json(manager, "POST", riskBody(`HU-060 legado ${marker}`, {
    methodId: "legacy-3x3-v1", assessmentStage: "UNSPECIFIED", likelihood: 2, impact: 3
  })));
  assert.equal(legacy.status, 201);
  const legacyRisk = (await legacy.json()).risk;
  const legacyControl = await fetch(`${baseUrl}/api/controls`, json(manager, "POST", {
    title: `HU-060 control legado ${marker}`, description: "Una revisión independiente documenta los casos observados.",
    type: "DETECTIVE", frequency: "Monthly", ownerId: 3, riskIds: [legacyRisk.id], rating: 4,
    note: "La evaluación inicial refleja la evidencia disponible para revisar el proceso."
  }));
  const legacyControlRecord = (await legacyControl.json()).control;
  const baselineRequired = await fetch(`${baseUrl}/api/controls/${legacyControlRecord.id}/risks/${legacyRisk.id}/assessment`, json(manager, "POST", pairBody()));
  assert.equal(baselineRequired.status, 409);
  assert.equal(legacyRisk.methodId, "legacy-3x3-v1");
});
