export const BASELINE_METHOD_ID = "vera-5x5-baseline-v1";
export const LEGACY_METHOD_ID = "legacy-3x3-v1";

export const BASELINE_METHOD_FALLBACK = {
  id: BASELINE_METHOD_ID,
  name: "Matriz cualitativa VERA 5×5",
  stage: "INHERENT",
  likelihood: ["Remota", "Poco probable", "Probable", "Altamente probable", "Inminente"],
  impact: ["Menor", "Bajo", "Moderado", "Alto", "Crítico"],
  matrix: [["Bajo", "Bajo", "Bajo", "Bajo", "Bajo"], ["Bajo", "Bajo", "Bajo", "Moderado", "Moderado"],
    ["Bajo", "Bajo", "Moderado", "Alto", "Alto"], ["Bajo", "Moderado", "Alto", "Alto", "Crítico"],
    ["Bajo", "Moderado", "Alto", "Crítico", "Crítico"]],
  matrixVersion: "vera-risk-matrix-1.0.0", approvedEnterprisePolicy: false
};

export const LEGACY_METHOD_FALLBACK = {
  id: LEGACY_METHOD_ID,
  name: "Matriz histórica VERA 3×3",
  stage: "UNSPECIFIED",
  likelihood: ["Baja", "Media", "Alta"],
  impact: ["Bajo", "Medio", "Alto"],
  approvedEnterprisePolicy: false
};

export const riskLevelFor = (method, likelihood, impact) => {
  if (method?.id === BASELINE_METHOD_ID) {
    return method.matrix?.[Number(likelihood) - 1]?.[Number(impact) - 1] || "—";
  }
  const score = Number(likelihood) * Number(impact);
  return score <= 2 ? "Bajo" : score <= 4 ? "Medio" : "Alto";
};
