import test from "node:test";
import assert from "node:assert/strict";
import { BASELINE_METHOD_FALLBACK, LEGACY_METHOD_FALLBACK, riskLevelFor } from "../src/utils/riskMethods.js";

test("the shared 5x5 preview matches the versioned inherent matrix", () => {
  assert.equal(riskLevelFor(BASELINE_METHOD_FALLBACK, 3, 4), "Alto");
  assert.equal(riskLevelFor(BASELINE_METHOD_FALLBACK, 5, 5), "Crítico");
  assert.equal(riskLevelFor(BASELINE_METHOD_FALLBACK, 0, 4), "—");
});

test("legacy risk previews keep the historical 3x3 categories", () => {
  assert.equal(riskLevelFor(LEGACY_METHOD_FALLBACK, 1, 2), "Bajo");
  assert.equal(riskLevelFor(LEGACY_METHOD_FALLBACK, 2, 2), "Medio");
  assert.equal(riskLevelFor(LEGACY_METHOD_FALLBACK, 3, 3), "Alto");
});
