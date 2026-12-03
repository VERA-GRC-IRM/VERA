
const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  DIRECTOR: "DIRECTOR",
  GERENTE: "GERENTE",
  AUDITOR: "AUDITOR",
  JEFATURA: "JEFATURA"
};

const ASSIGNABLE_ROLES = [
  ROLES.DIRECTOR,
  ROLES.GERENTE,
  ROLES.AUDITOR,
  ROLES.JEFATURA
];

// Existing roles are unchanged. AUDITOR has the narrowest existing portfolio view.
const DEFAULT_ROLE = ROLES.AUDITOR;

// Director y Super Admin pueden consultar usuarios.
const USER_VIEW_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.DIRECTOR
];

// Solo Super Admin puede modificar cuentas.
const USER_ADMIN_ROLES = [
  ROLES.SUPER_ADMIN
];

// Director queda excluido de todas estas operaciones.
const RISK_CONTROL_MANAGE_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.GERENTE
];

// Auditor requires the assigned-audit check in riskAuditService for these writes.
const AUDIT_RISK_MANAGE_ROLES = [
  ...RISK_CONTROL_MANAGE_ROLES,
  ROLES.AUDITOR
];

const CONTROL_MANAGE_ROLES = [
  ...RISK_CONTROL_MANAGE_ROLES,
  ROLES.AUDITOR
];

const AUDIT_PROPOSAL_CREATE_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.GERENTE,
  ROLES.JEFATURA
];

const AUDIT_PROPOSAL_DELETE_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.GERENTE
];

const PLANNING_APPROVE_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.GERENTE
];
// Roles que pueden abrir el módulo de Planificación (tablero de propuestas).
// Debe coincidir con PLANNING_VIEW_ROLES del frontend. Auditor queda excluido.
const PLANNING_VIEW_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.DIRECTOR,
  ROLES.GERENTE,
  ROLES.JEFATURA
];

// Roles autorizados para registrar evidencias y comentarios.
const RECORD_CREATE_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.GERENTE,
  ROLES.AUDITOR,
  ROLES.JEFATURA
];

module.exports = {
  ROLES,
  ASSIGNABLE_ROLES,
  DEFAULT_ROLE,
  USER_VIEW_ROLES,
  USER_ADMIN_ROLES,
  RISK_CONTROL_MANAGE_ROLES,
  AUDIT_RISK_MANAGE_ROLES,
  CONTROL_MANAGE_ROLES,
  AUDIT_PROPOSAL_CREATE_ROLES,
  AUDIT_PROPOSAL_DELETE_ROLES,
  PLANNING_APPROVE_ROLES,
  PLANNING_VIEW_ROLES,
  RECORD_CREATE_ROLES
};
