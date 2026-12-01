const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET ||= "audit-log-integration-test-secret-32-characters";

const app = require("../server");
const { logActivity, query } = require("../services/auditLogger");
const { startTestServer } = require("./helpers/testServer");

const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
const request = (baseUrl, token, query = "") => fetch(`${baseUrl}/api/audit/${query}`, {
  headers: token ? { Authorization: `Bearer ${token}` } : {}
});

test("RNF-04: access log query is restricted and filters a specific test event", async (context) => {
  const baseUrl = await startTestServer(context, app);
  const marker = `quality-${Date.now()}`;
  const proposalId = `TEST-${Date.now()}`;
  await logActivity({
    actor: { id: 3, username: marker, role: "GERENTE" },
    action: "TEST_QUALITY_EVENT",
    details: { proposalId }
  });

  assert.equal((await request(baseUrl, null, `?action=TEST_QUALITY_EVENT`)).status, 401);
  assert.equal((await request(baseUrl, tokenFor(2), `?action=TEST_QUALITY_EVENT`)).status, 403);

  const response = await request(baseUrl, tokenFor(1), `?action=TEST_QUALITY_EVENT&actor=${marker}&entityId=${proposalId}&limit=1`);
  assert.equal(response.status, 200);
  const { entries } = await response.json();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].actor.username, marker);
  assert.equal(entries[0].details.proposalId, proposalId);
  assert.ok(Number.isFinite(Date.parse(entries[0].date)));
});

test("recent audit activity is available to authenticated users and links visible audit records", async (context) => {
  const baseUrl = await startTestServer(context, app);
  const entry = await logActivity({
    actor: { id: 3, username: `recent-${Date.now()}`, role: "GERENTE" },
    action: "AUDIT_COMMENT_ADDED",
    details: { proposalId: "AUD-01", title: "Auditoría de controles de acceso" }
  });

  assert.equal((await request(baseUrl, null, "recent")).status, 401);

  const response = await request(baseUrl, tokenFor(2), "recent");
  assert.equal(response.status, 200);
  const { entries } = await response.json();
  const activity = entries.find((item) => item.id === entry.id);
  assert.deepEqual(activity.audit, {
    id: "AUD-01",
    title: "Auditoría de controles de acceso",
    status: "OPEN"
  });
  assert.equal(activity.action, "AUDIT_COMMENT_ADDED");

  const auditorResponse = await request(baseUrl, tokenFor(5), "recent");
  assert.equal(auditorResponse.status, 200);
  const { entries: auditorEntries } = await auditorResponse.json();
  assert.equal(auditorEntries.some((item) => item.id === entry.id), false);
});

test("temporary in-memory activity older than seven days is purged", () => {
  const marker = `retention-${Date.now()}`;
  const entry = logActivity({
    actor: { id: 3, username: marker, role: "GERENTE" },
    action: "TEST_ACTIVITY_RETENTION"
  });

  const actualNow = Date.now;
  try {
    Date.now = () => Date.parse(entry.date) + 7 * 24 * 60 * 60 * 1000 + 1;
    assert.equal(query({ action: "TEST_ACTIVITY_RETENTION", actor: marker }).length, 0);
  } finally {
    Date.now = actualNow;
  }
});
