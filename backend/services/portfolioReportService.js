const planningRepository = require("../repositories/planningRepository");
const riskRepository = require("../repositories/riskRepository");
const controlRepository = require("../repositories/controlRepository");
const findingRepository = require("../repositories/findingRepository");
const evidenceRepository = require("../repositories/evidenceRepository");
const { ROLES } = require("../config/roles");
const { relateAudit } = require("./auditContextService");
const { searchAudits } = require("./auditSearch");
const { filterByVisibleScope, projectVisibleRiskRelations } = require("./recordScopeVisibility");
const { summarizeResidualRisk } = require("../config/riskCalculationMethod");

const buildPortfolioReport = async (user, filters) => {
  if (!Object.values(ROLES).includes(user.role)) {
    const error = new Error("Este rol no tiene acceso a reportes.");
    error.status = 403;
    throw error;
  }
  const [allAudits, allRisks, allControls, allFindings, allEvidence] = await Promise.all([
    planningRepository.getAll(), riskRepository.getAll(), controlRepository.getAll(),
    findingRepository.getAll(), evidenceRepository.getAll()
  ]);
  const auditor = user.role === ROLES.AUDITOR;
  const scopedAudits = await filterByVisibleScope(user, allAudits);
  const audits = searchAudits(auditor
    ? scopedAudits.filter((audit) => audit.responsibleId === user.id) : scopedAudits, filters);
  const { risks, controls, findings } = await projectVisibleRiskRelations(
    user, allRisks, allControls, allFindings, allAudits);
  const riskIds = new Set(risks.map((risk) => risk.id));
  const controlIds = new Set(controls.map((control) => control.id));
  const evidence = auditor ? allEvidence.filter((item) =>
    (item.entityType === "AUDIT" && audits.some((audit) => audit.id === item.entityId)) ||
    (item.entityType === "RISK" && riskIds.has(item.entityId)) ||
    (item.entityType === "CONTROL" && controlIds.has(item.entityId))) : allEvidence;

  const rows = audits.map((audit) => {
    const related = relateAudit(audit.id, { risks, controls, findings, evidence });
    return {
      audit: {
        id: audit.id, title: audit.title, status: audit.status, area: audit.area,
        type: audit.type, objective: audit.objective, responsible: audit.responsible,
        responsibleId: audit.responsibleId ?? null, orgUnitId: audit.orgUnitId ?? null,
        quarter: audit.quarter, year: audit.year, startDate: audit.startDate,
        endDate: audit.endDate, risk: audit.risk, progress: audit.progress,
        plannedHours: audit.plannedHours ?? null, executedHours: audit.executedHours ?? null
      },
      risks: related.risks.map((risk) => {
        const relation = (risk.auditLinks || []).find((link) => link.auditId === audit.id);
        return {
          id: risk.id, title: risk.title, description: risk.description, area: risk.area,
          likelihood: relation?.likelihood ?? risk.likelihood,
          impact: relation?.impact ?? risk.impact,
          score: relation?.score ?? risk.score,
          level: relation?.level ?? risk.level,
          status: relation?.status ?? risk.status,
          methodId: risk.methodId, assessmentStage: risk.assessmentStage,
          matrixVersion: risk.matrixVersion, note: relation?.note ?? risk.note,
          ownerName: risk.ownerName,
          residualAssessment: summarizeResidualRisk(risk, controls)
        };
      }),
      controls: related.controls.map(({ id, title, description, type, frequency, effectiveness,
        ownerName, status, riskIds }) => ({ id, title, description, type, frequency, effectiveness,
        ownerName, status, riskIds: (riskIds || []).filter((riskId) => related.risks.some((risk) => risk.id === riskId)) })),
      findings: related.findings.map(({ id, title, description, rootCause, severity, status,
        responsibleName, dueDate }) => ({ id, title, description, rootCause, severity, status,
        responsibleName, dueDate })),
      evidence: related.evidence.map((item) => ({ id: item.id, title: item.title,
        description: item.description, entityType: item.entityType, entityId: item.entityId,
        evidenceType: item.evidenceType, createdAt: item.createdAt,
        mime: item.file?.mime || "", size: item.file?.size ?? null })),
      evidenceCount: related.evidence.length
    };
  });
  const unique = (field) => new Set(rows.flatMap((row) => row[field].map(({ id }) => id))).size;
  const sumHours = (field) => Number(rows.reduce((sum, row) => sum + (row.audit[field] ?? 0), 0).toFixed(2));
  return {
    asOf: new Date().toISOString(),
    scope: auditor ? "Expedientes asignados y relaciones visibles para tu cuenta" : "Portafolio visible para tu rol",
    filters: Object.fromEntries(Object.entries(filters).map(([key, value]) => [key, value || ""])),
    total: rows.length,
    indicators: {
      audits: rows.length, risks: unique("risks"), controls: unique("controls"),
      findings: unique("findings"), evidence: unique("evidence"),
      plannedHours: sumHours("plannedHours"), executedHours: sumHours("executedHours"),
      auditsWithPlannedHours: rows.filter((row) => row.audit.plannedHours !== null).length,
      auditsWithExecutedHours: rows.filter((row) => row.audit.executedHours !== null).length
    },
    rows
  };
};

const CSV_COLUMNS = ["ID auditoría", "Título", "Estado", "Área", "Unidad ID", "Tipo", "Objetivo", "Responsable",
  "Trimestre", "Año", "Inicio", "Fin", "Riesgo", "Avance %", "Riesgos vinculados",
  "Controles vinculados", "Hallazgos vinculados", "Evidencias vinculadas", "Horas planeadas", "Horas ejecutadas"];
const safeCell = (value) => {
  const text = String(value ?? "").replace(/^[\s\u0000-\u001f]*([=+\-@])/u, "'$&").replace(/\u0000/g, "");
  return `"${text.replace(/"/g, '""')}"`;
};
const listTitles = (items) => items.map((item) => `${item.id}: ${item.title}`).join("; ");
const reportRowValues = ({ audit, risks, controls, findings, evidence = [] }) => [
  audit.id, audit.title, audit.status, audit.area, audit.orgUnitId, audit.type, audit.objective,
  audit.responsible, audit.quarter, audit.year, audit.startDate, audit.endDate,
  audit.risk, audit.progress, listTitles(risks), listTitles(controls),
  listTitles(findings), listTitles(evidence), audit.plannedHours, audit.executedHours
];
const reportToCsv = (report) => {
  const lines = [CSV_COLUMNS.map(safeCell).join(",")];
  for (const row of report.rows) lines.push(reportRowValues(row).map(safeCell).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
};

module.exports = { buildPortfolioReport, reportToCsv, CSV_COLUMNS, reportRowValues };
