const { PLANNING_APPROVE_ROLES, AUDIT_PROPOSAL_CREATE_ROLES } = require("../config/roles");
const { METHOD_ID, MATRIX_VERSION, LIKELIHOOD_LABELS, IMPACT_LABELS, RISK_LEVELS,
  RISK_MATRIX, summarizeResidualRisk } = require("../config/riskCalculationMethod");

const dashboardCopy = {
  SUPER_ADMIN: {
    title: "Control ejecutivo del portafolio",
    description: "Riesgos, decisiones y ejecución de todas las auditorías.",
    scopeLabel: "Portafolio completo"
  },
  DIRECTOR: {
    title: "Consulta del portafolio",
    description: "Consulta propuestas y da seguimiento a la ejecución.",
    scopeLabel: "Portafolio completo"
  },
  GERENTE: {
    title: "Seguimiento de planeación",
    description: "Revisa propuestas abiertas y el avance del plan anual.",
    scopeLabel: "Planeación"
  },
  AUDITOR: {
    title: "Mis auditorías asignadas",
    description: "Consulta tu carga, prioridades y auditorías en curso.",
    scopeLabel: "Solo mis asignaciones"
  },
  JEFATURA: {
    title: "Seguimiento del portafolio",
    description: "Propón auditorías y consulta las prioridades del portafolio.",
    scopeLabel: "Planeación y seguimiento"
  }
};

const inPeriod = (proposal, selectedPeriod) => {
  if (selectedPeriod.period === "all") return true;
  if (Number(proposal.year) !== selectedPeriod.year) return false;
  if (selectedPeriod.period === "year") return true;
  if (selectedPeriod.period === "quarter") return proposal.quarter === selectedPeriod.quarter;
  return (selectedPeriod.semester === 1 ? ["Q1", "Q2"] : ["Q3", "Q4"]).includes(proposal.quarter);
};

const getRiskAssessmentSummary = (activeAudits, risks = [], controls = []) => {
  const activeAuditIds = new Set(activeAudits.map((audit) => audit.id));
  const linkedRisks = risks.filter((risk) => activeAuditIds.has(risk.linkedAuditId) ||
    (risk.auditLinks || []).some((link) => activeAuditIds.has(link.auditId)));
  const assessed = linkedRisks.filter((risk) => risk.methodId === METHOD_ID &&
    risk.assessmentStage === "INHERENT" && risk.matrixVersion === MATRIX_VERSION &&
    Number.isInteger(risk.likelihood) && Number.isInteger(risk.impact));
  const inherentMatrix = LIKELIHOOD_LABELS.map((likelihoodLabel, row) => IMPACT_LABELS.map((impactLabel, column) => ({
    likelihood: row + 1, likelihoodLabel, impact: column + 1, impactLabel,
    level: RISK_MATRIX[row][column],
    count: assessed.filter((risk) => risk.likelihood === row + 1 && risk.impact === column + 1).length
  })));
  const residualLevels = RISK_LEVELS.map((level) => ({ level, count: 0 }));
  let residualReviewRequired = 0;
  let residualNotAssessed = 0;
  for (const risk of linkedRisks) {
    const residual = summarizeResidualRisk(risk, controls);
    if (residual.status === "CALCULATED") {
      const matchingLevel = residualLevels.find((item) => item.level === residual.residualLevel);
      if (matchingLevel) matchingLevel.count += 1;
    } else if (residual.status === "REVIEW_REQUIRED") residualReviewRequired += 1;
    else residualNotAssessed += 1;
  }
  return {
    linkedRiskCount: linkedRisks.length,
    inherent: { matrix: inherentMatrix, assessedCount: assessed.length,
      otherMethodCount: linkedRisks.length - assessed.length,
      highOrCriticalCount: assessed.filter((risk) => ["Alto", "Crítico"].includes(risk.level)).length },
    residual: { levels: residualLevels,
      calculatedCount: residualLevels.reduce((sum, item) => sum + item.count, 0),
      reviewRequiredCount: residualReviewRequired, notAssessedCount: residualNotAssessed }
  };
};

const getDashboardForUser = (user, proposals, findings = [], selectedPeriod = { period: "all" }, riskData = {}) => {
  const isAuditor = user.role === "AUDITOR";
  const visibleProposals = isAuditor
    ? proposals.filter((proposal) => proposal.responsibleId === user.id && inPeriod(proposal, selectedPeriod))
    : proposals.filter((proposal) => inPeriod(proposal, selectedPeriod));
  const activeAudits = visibleProposals.filter((proposal) => proposal.status === "ACTIVE");
  const openFindings = findings.filter((finding) => ["OPEN", "PENDING_CLOSURE"].includes(finding.status));
  const executingAudits = visibleProposals.filter((proposal) => ["ACTIVE", "CLOSED"].includes(proposal.status));
  const statusCounts = ["OPEN", "APPROVED", "ACTIVE", "CLOSED", "REJECTED"].map((status) => ({
    status,
    count: visibleProposals.filter((proposal) => proposal.status === status).length
  }));
  const riskAssessment = getRiskAssessmentSummary(activeAudits, riskData.risks || [], riskData.controls || []);
  let pendingItems;
  if (PLANNING_APPROVE_ROLES.includes(user.role)) {
    pendingItems = visibleProposals.filter((proposal) => proposal.status === "OPEN");
  } else if (user.role === "AUDITOR") {
    pendingItems = visibleProposals.filter((proposal) => ["OPEN", "APPROVED", "ACTIVE"].includes(proposal.status));
  } else if (user.role === "JEFATURA") {
    pendingItems = visibleProposals.filter((proposal) => proposal.status === "OPEN" && proposal.createdBy?.id === user.id);
  } else if (AUDIT_PROPOSAL_CREATE_ROLES.includes(user.role)) {
    pendingItems = visibleProposals.filter((proposal) => proposal.status === "OPEN");
  } else {
    pendingItems = visibleProposals.filter((proposal) => proposal.status === "ACTIVE");
  }

  const heading = dashboardCopy[user.role] || dashboardCopy.JEFATURA;
  return {
    role: user.role,
    ...heading,
    selectedPeriod,
    metrics: {
      total: visibleProposals.length,
      pending: visibleProposals.filter((proposal) => proposal.status === "OPEN").length,
      active: activeAudits.length,
      openFindings: openFindings.length,
      highRisk: riskAssessment.inherent.highOrCriticalCount,
      averageProgress: executingAudits.length
        ? Math.round(executingAudits.reduce((total, proposal) => total + (proposal.progress ?? 0), 0) / executingAudits.length)
        : 0
    },
    statusCounts,
    riskAssessment,
    pendingItems: pendingItems.slice(0, 8).map((proposal) => ({
      id: proposal.id,
      title: proposal.title,
      area: proposal.area,
      status: proposal.status,
      risk: proposal.risk,
      quarter: proposal.quarter,
      year: proposal.year,
      progress: proposal.progress ?? 0
    })),
    permissions: {
      canCreate: AUDIT_PROPOSAL_CREATE_ROLES.includes(user.role),
      canApprove: PLANNING_APPROVE_ROLES.includes(user.role),
      canManageExecution: PLANNING_APPROVE_ROLES.includes(user.role)
    }
  };
};

module.exports = { getDashboardForUser, getRiskAssessmentSummary };
