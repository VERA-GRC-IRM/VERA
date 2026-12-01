const test = require("node:test");
const assert = require("node:assert/strict");

test("temporary in-memory activity expires after seven days", (context) => {
  const startedAt = Date.UTC(2026, 0, 1);
  context.mock.timers.enable({ apis: ["Date", "setInterval"], now: startedAt });
  const auditLogger = require("../services/auditLogger");
  const action = `RETENTION_TEST_${startedAt}`;

  auditLogger.logActivity({
    actor: { id: 1, username: "retention-test", role: "SUPER_ADMIN" },
    action
  });
  context.mock.timers.tick(7 * 24 * 60 * 60 * 1000);
  assert.equal(auditLogger.query({ action }).length, 1);

  context.mock.timers.tick(60 * 1000);
  assert.equal(auditLogger.query({ action }).length, 0);
});
