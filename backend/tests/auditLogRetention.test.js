const test = require("node:test");
const assert = require("node:assert/strict");

const loggerPath = require.resolve("../services/auditLogger");
let scheduledPurge;
const loadLogger = (mode, setIntervalImpl = global.setInterval) => {
  const previousMode = process.env.VERA_AUDIT_STORE;
  const actualSetInterval = global.setInterval;
  process.env.VERA_AUDIT_STORE = mode;
  global.setInterval = setIntervalImpl;
  delete require.cache[loggerPath];
  try {
    return require(loggerPath);
  } finally {
    global.setInterval = actualSetInterval;
    if (previousMode === undefined) delete process.env.VERA_AUDIT_STORE;
    else process.env.VERA_AUDIT_STORE = previousMode;
  }
};
const memoryLogger = loadLogger("memory", (callback) => {
  scheduledPurge = callback;
  return { unref() {} };
});

test("memory activity is automatically purged after seven days", () => {
  const marker = `scheduled-retention-${Date.now()}`;
  const entry = memoryLogger.logActivity({
    actor: { id: 3, username: marker, role: "GERENTE" },
    action: "TEST_SCHEDULED_ACTIVITY_RETENTION"
  });
  const actualNow = Date.now;
  try {
    Date.now = () => Date.parse(entry.date) + 7 * 24 * 60 * 60 * 1000 + 1;
    scheduledPurge();
  } finally {
    Date.now = actualNow;
  }

  assert.equal(memoryLogger.query({ action: "TEST_SCHEDULED_ACTIVITY_RETENTION", actor: marker }).length, 0);
});

test("Supabase formal audit storage does not schedule temporary purging", () => {
  const formalLogger = loadLogger("supabase", () => {
    throw new Error("formal audit store must not schedule temporary purging");
  });
  assert.equal(typeof formalLogger.query, "function");
});
