const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET ||= "role-permissions-integration-test-secret-32-characters";

const app = require("../server");
const { startTestServer } = require("./helpers/testServer");

const roles = [
  { role: "SUPER_ADMIN", id: 1 },
  { role: "DIRECTOR", id: 2 },
  { role: "GERENTE", id: 3 },
  { role: "JEFATURA", id: 4 },
  { role: "AUDITOR", id: 5 }
];
const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
const request = (baseUrl, token, path, method = "GET", body) => fetch(`${baseUrl}${path}`, {
  method,
  headers: {
    Authorization: `Bearer ${token}`,
    ...(body ? { "Content-Type": "application/json" } : {})
  },
  ...(body ? { body: JSON.stringify(body) } : {})
});

test("HU-058: cada rol conserva lectura autorizada y las escrituras denegadas por la API", async (context) => {
  const baseUrl = await startTestServer(context, app);
  const readRoutes = [
    "/api/dashboard",
    "/api/planning",
    "/api/risks",
    "/api/controls",
    "/api/findings",
    "/api/business-context",
    "/api/audit/recent"
  ];
  const rolePolicies = [
    { method: "GET", path: "/api/users", allowed: ["SUPER_ADMIN", "DIRECTOR"] },
    { method: "GET", path: "/api/audit", allowed: ["SUPER_ADMIN"] },
    { method: "GET", path: "/api/business-context/owners", allowed: ["SUPER_ADMIN"] },
    { method: "GET", path: "/api/org-units", allowed: ["SUPER_ADMIN"] },
    { method: "POST", path: "/api/planning", allowed: ["SUPER_ADMIN", "GERENTE", "JEFATURA"] },
    { method: "POST", path: "/api/planning/HU-058-NOT-FOUND/approve", allowed: ["SUPER_ADMIN", "GERENTE"] },
    { method: "POST", path: "/api/risks", allowed: ["SUPER_ADMIN", "GERENTE"] },
    { method: "POST", path: "/api/controls", allowed: ["SUPER_ADMIN", "GERENTE", "AUDITOR"] },
    { method: "POST", path: "/api/findings", allowed: ["SUPER_ADMIN", "GERENTE", "AUDITOR"] },
    { method: "POST", path: "/api/evidence", allowed: ["SUPER_ADMIN", "GERENTE", "AUDITOR", "JEFATURA"] },
    { method: "POST", path: "/api/actions", allowed: ["SUPER_ADMIN", "GERENTE", "AUDITOR", "JEFATURA"] },
    { method: "POST", path: "/api/business-context", allowed: ["SUPER_ADMIN"] },
    { method: "POST", path: "/api/org-units", allowed: ["SUPER_ADMIN"] },
    { method: "POST", path: "/api/risk-library/categories", allowed: ["SUPER_ADMIN"] },
    { method: "PATCH", path: "/api/users/999999/status", allowed: ["SUPER_ADMIN"] }
  ];

  for (const { role, id } of roles) {
    const token = tokenFor(id);
    for (const path of readRoutes) {
      const response = await request(baseUrl, token, path, "GET");
      assert.equal(response.status, 200, `${role} should be able to read ${path}`);
    }

    for (const { method, path, allowed } of rolePolicies) {
      const body = ["GET", "HEAD"].includes(method) ? undefined : {};
      const response = await request(baseUrl, token, path, method, body);
      if (allowed.includes(role)) {
        assert.notEqual(response.status, 403, `${role} should reach validation for ${method} ${path}`);
      } else {
        assert.equal(response.status, 403, `${role} must be denied ${method} ${path}`);
      }
    }
  }
});
