import http from "k6/http";
import { check, sleep } from "k6";
import exec from "k6/execution";
import { Counter } from "k6/metrics";

const target = __ENV.VERA_STAGING_URL;
const token = __ENV.VERA_LOAD_TEST_TOKEN;
const allowedHost = __ENV.VERA_LOAD_TEST_ALLOWED_HOST;
const burst = __ENV.VERA_LOAD_TEST_PROFILE === "isolated-bursts";
const users = burst ? JSON.parse(__ENV.VERA_LOAD_TEST_SESSIONS || "[]") : [];
const rateLimited = new Counter("vera_rate_limited");
function validateConfiguration() {
  if (!target || (!burst && !token) || !allowedHost) {
    throw new Error("Set VERA_STAGING_URL, VERA_LOAD_TEST_TOKEN, and VERA_LOAD_TEST_ALLOWED_HOST before running this test.");
  }

  const match = /^https:\/\/([^/?#]+)\/?$/i.exec(target);
  if (!match || match[1].includes("@")) {
    throw new Error("Use an HTTPS staging origin without embedded credentials, path, query string, or fragment.");
  }

  if (match[1].toLowerCase() !== allowedHost.toLowerCase()) {
    throw new Error("The staging URL host does not match VERA_LOAD_TEST_ALLOWED_HOST; refusing to generate load.");
  }
  if (burst && (!/^127\.0\.0\.1:\d+$/u.test(match[1]) ||
      users.length !== 250 || users.some((session) => typeof session !== "string"))) {
    throw new Error("The isolated profile requires 250 synthetic sessions and a loopback HTTPS target.");
  }
}

validateConfiguration();
const targetHost = /^https:\/\/([^/?#]+)\/?$/i.exec(target)[1];
const baseUrl = `https://${targetHost}`;

const thresholds = {
  http_req_failed: ["rate<0.01"],
  http_req_duration: ["p(95)<1500"],
  checks: ["rate>0.99"]
};
const burstScenario = (vus, startTime) => ({
  executor: "per-vu-iterations", vus, iterations: 1, maxDuration: "20s", startTime
});
export const options = {
  ...(burst ? {
    scenarios: {
      cohort_150: burstScenario(150, "0s"),
      cohort_250: burstScenario(250, "25s")
    }
  } : { stages: [
    { duration: "1m", target: 150 },
    { duration: "1m", target: 150 },
    { duration: "30s", target: 250 },
    { duration: "1m", target: 250 },
    { duration: "1m", target: 0 }
  ] }),
  thresholds: burst ? {
    ...thresholds,
    vera_rate_limited: ["count==0"],
    "http_reqs{scenario:cohort_150}": ["count==150"],
    "http_reqs{scenario:cohort_250}": ["count==250"],
    "http_req_duration{scenario:cohort_150}": ["p(95)<1500"],
    "http_req_duration{scenario:cohort_250}": ["p(95)<1500"]
  } : thresholds
};

export default function () {
  const response = http.get(`${baseUrl}/api/dashboard`, {
    headers: { Authorization: `Bearer ${burst ? users[exec.scenario.iterationInTest] : token}` },
    redirects: 0,
    tags: { endpoint: "dashboard-read" }
  });

  check(response, {
    "dashboard responds with HTTP 200": (res) => res.status === 200,
    "dashboard responds with expected data": (res) => {
      if (!(res.headers["Content-Type"] || "").includes("application/json")) return false;
      if (!burst) return true;
      try { return res.json("role") === "DIRECTOR" && res.json("metrics.total") === 100; }
      catch { return false; }
    }
  });
  rateLimited.add(response.status === 429 ? 1 : 0);
  if (!burst) sleep(1);
}

export function handleSummary(data) {
  const metrics = data.metrics;
  const responseTime = metrics.http_req_duration.values;
  const requestCount = metrics.http_reqs.values.count;
  const failedRate = metrics.http_req_failed.values.rate;
  const checkRate = metrics.checks.values.rate;
  const actualDurationMs = data.state.testRunDurationMs;
  const summary = {
    outcome: Object.values(metrics).some((metric) =>
      Object.values(metric.thresholds || {}).some((threshold) => !threshold.ok)) ? "FAIL" : "PASS",
    generatedAtUtc: new Date().toISOString(),
    startedAtUtc: new Date(Date.now() - actualDurationMs).toISOString(),
    durationSeconds: Number((actualDurationMs / 1000).toFixed(2)),
    commit: __ENV.VERA_TEST_COMMIT || "local",
    runId: __ENV.VERA_TEST_RUN_ID || null,
    target: `${baseUrl}/api/dashboard`,
    stages: [150, 250],
    profile: burst ? "isolated-bursts" : "sustained-ramps",
    rateLimited: metrics.vera_rate_limited.values.count,
    cohorts: burst ? [150, 250].map((members) => ({
      members,
      requests: metrics[`http_reqs{scenario:cohort_${members}}`].values.count,
      p95Ms: Number(metrics[`http_req_duration{scenario:cohort_${members}}`].values["p(95)"].toFixed(2))
    })) : null,
    requests: requestCount,
    failedRequestRate: Number((failedRate * 100).toFixed(3)),
    checkSuccessRate: Number((checkRate * 100).toFixed(3)),
    responseMs: {
      average: Number(responseTime.avg.toFixed(2)),
      p90: Number(responseTime["p(90)"].toFixed(2)),
      p95: Number(responseTime["p(95)"].toFixed(2)),
      maximum: Number(responseTime.max.toFixed(2))
    },
    thresholds: { failedRequestRatePercent: "<1%", responseP95Ms: "<1500 ms", endpointStatus: "HTTP 200 JSON" }
  };

  const report = [
    "# VERA — Informe de carga del panel",
    "",
    `- **Resultado:** ${summary.outcome}`,
    `- **Inicio UTC:** ${summary.startedAtUtc}`,
    `- **Fin UTC:** ${summary.generatedAtUtc}`,
    `- **Duración:** ${summary.durationSeconds} s`,
    `- **Commit:** ${summary.commit}`,
    `- **Endpoint:** ${summary.target}`,
    burst ? "- **Perfil:** dos ráfagas separadas de 150 y 250 sesiones de prueba, con una lectura por sesión."
      : "- **Perfil:** rampa a 150 VUs, sostener 60 s, rampa a 250 VUs, sostener 60 s y reducción gradual.",
    `- **Solicitudes:** ${summary.requests}`,
    `- **Respuestas HTTP 429:** ${summary.rateLimited}`,
    `- **Solicitudes fallidas:** ${summary.failedRequestRate}% (umbral <1%)`,
    `- **Checks HTTP 200/JSON:** ${summary.checkSuccessRate}% (umbral >99%)`,
    `- **Latencia promedio:** ${summary.responseMs.average} ms`,
    `- **Latencia p90:** ${summary.responseMs.p90} ms`,
    `- **Latencia p95:** ${summary.responseMs.p95} ms (umbral <1500 ms)`,
    `- **Latencia máxima:** ${summary.responseMs.maximum} ms`,
    "",
    burst ? "Staging efímero en el runner con PostgreSQL y solicitudes HTTPS locales. El perfil mide aperturas concurrentes del panel y conserva el límite global de solicitudes."
      : "Este informe mide lecturas concurrentes de la API del panel con una credencial de prueba compartida. No simula sesiones únicas ni prueba almacenamiento binario, persistencia o múltiples regiones."
  ].join("\n");

  return {
    "quality-report/load-summary.json": JSON.stringify(summary, null, 2),
    "quality-report/load-summary.md": report
  };
}
