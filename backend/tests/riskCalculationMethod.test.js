const test = require("node:test");
const assert = require("node:assert/strict");
const { METHOD_ID, MATRIX_VERSION, RISK_MATRIX, CONTROL_LEVEL_MATRIX,
  VULNERABILITY_MATRIX, CONTROL_RATING_GUIDANCE, calculateRisk, calculateControlLevel, calculateVulnerability, upperMedian, controlFingerprint,
  inherentVersion, currentPairAssessment, summarizeResidualRisk } = require("../config/riskCalculationMethod");

test("HU-Vera-060: versioned 5x5 matrix returns explicit inherent categories", () => {
  assert.equal(RISK_MATRIX.length, 5);
  assert.ok(RISK_MATRIX.every((row) => row.length === 5));
  assert.deepEqual(calculateRisk(3, 4), { likelihood: 3, impact: 4, score: 12,
    level: "Alto", methodId: METHOD_ID, assessmentStage: "INHERENT", matrixVersion: MATRIX_VERSION });
  assert.equal(calculateRisk(5, 5).level, "Crítico");
  assert.throws(() => calculateRisk(0, 2), RangeError);
});

test("HU-Vera-060: control level is the lower of design and effectiveness", () => {
  assert.equal(CONTROL_LEVEL_MATRIX[1][4], "Funcional");
  assert.deepEqual(CONTROL_RATING_GUIDANCE.design.map((rating) => rating.value), [1, 2, 3, 4, 5]);
  assert.deepEqual(CONTROL_RATING_GUIDANCE.effectiveness.map((rating) => rating.value), [1, 2, 3, 4, 5]);
  assert.ok(CONTROL_RATING_GUIDANCE.design.every((rating) => rating.description && rating.evidenceRequired));
  assert.ok(CONTROL_RATING_GUIDANCE.effectiveness.every((rating) => rating.description && rating.evidenceRequired));
  assert.equal(calculateControlLevel(2, 5).controlLevel, "Funcional");
  assert.equal(calculateControlLevel(5, 2).controlLevel, "Funcional");
  assert.throws(() => calculateControlLevel(6, 2), RangeError);
});

test("HU-Vera-060: vulnerability derives from inherent risk and control level through an explicit monotonic matrix", () => {
  assert.equal(VULNERABILITY_MATRIX.length, 4);
  assert.ok(VULNERABILITY_MATRIX.every((row) => row.length === 5));
  assert.equal(calculateVulnerability("Alto", "Inicial").vulnerability, "Alto");
  assert.equal(calculateVulnerability("Alto", "Definido").vulnerability, "Moderado");
  assert.equal(calculateVulnerability("Crítico", "Optimizado").vulnerability, "Alto");
  assert.throws(() => calculateVulnerability("Desconocido", "Inicial"), RangeError);
  for (const row of VULNERABILITY_MATRIX) {
    for (let index = 1; index < row.length; index += 1) {
      assert.ok(["Bajo", "Moderado", "Alto", "Crítico"].indexOf(row[index]) <= ["Bajo", "Moderado", "Alto", "Crítico"].indexOf(row[index - 1]));
    }
  }
  for (let row = 1; row < VULNERABILITY_MATRIX.length; row += 1) {
    for (let column = 0; column < VULNERABILITY_MATRIX[row].length; column += 1) {
      assert.ok(["Bajo", "Moderado", "Alto", "Crítico"].indexOf(VULNERABILITY_MATRIX[row][column]) >=
        ["Bajo", "Moderado", "Alto", "Crítico"].indexOf(VULNERABILITY_MATRIX[row - 1][column]));
    }
  }
});

test("HU-Vera-060: ordinal residual aggregation selects the conservative upper median", () => {
  assert.equal(upperMedian(["Bajo", "Alto"]), "Alto");
  assert.equal(upperMedian(["Crítico", "Bajo", "Moderado"]), "Moderado");
  assert.equal(upperMedian([]), null);
});

test("HU-Vera-060: control or inherent changes invalidate rather than silently reuse a pair score", () => {
  const risk = { id: "RSK-1", likelihood: 3, impact: 4, level: "Alto", evaluations: [
    { version: 2, methodId: METHOD_ID, assessmentStage: "INHERENT", matrixVersion: MATRIX_VERSION, likelihood: 3, impact: 4 }
  ] };
  const control = { id: "CTL-1", title: "Revisión", description: "Revisión de muestra documentada.",
    type: "DETECTIVE", frequency: "Monthly", riskIds: [risk.id], effectiveness: 4,
    evaluations: [{ version: 2, rating: 4 }] };
  const pair = { riskId: risk.id, vulnerability: "Bajo", basedOn: { riskEvaluationVersion: 2,
    controlFingerprint: controlFingerprint(control), methodId: METHOD_ID, matrixVersion: MATRIX_VERSION } };
  assert.equal(currentPairAssessment(risk, control, pair), true);
  control.effectiveness = 2;
  assert.equal(currentPairAssessment(risk, control, pair), false);
  assert.equal(summarizeResidualRisk(risk, [{ ...control, riskAssessments: [pair] }]).status, "REVIEW_REQUIRED");
  const outdatedRisk = { ...risk, evaluations: [{ ...risk.evaluations[0], matrixVersion: "vera-risk-matrix-0.9.0" }] };
  assert.equal(inherentVersion(outdatedRisk), null);
  assert.equal(summarizeResidualRisk(outdatedRisk, [control]).status, "INHERENT_ASSESSMENT_REQUIRED");
});
