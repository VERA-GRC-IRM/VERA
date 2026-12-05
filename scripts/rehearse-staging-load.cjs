const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");
const jwt = require("../backend/node_modules/jsonwebtoken");

const address = "127.0.0.1";
const databaseContainer = "supabase_db_vera";

async function listen(server) {
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, address, resolve));
  return `https://${address}:${server.address().port}`;
}

function query(sql) {
  return execFileSync("docker", ["exec", databaseContainer, "psql", "-U", "postgres", "-d", "postgres",
    "-qXAt", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

function forward(port, tlsOptions) {
  return https.createServer(tlsOptions, (request, response) => {
    const upstream = http.request({
      hostname: address, port, path: request.url, method: request.method,
      headers: { ...request.headers, host: `${address}:${port}` }
    }, (incoming) => {
      response.writeHead(incoming.statusCode, incoming.headers);
      incoming.pipe(response);
    });
    upstream.on("error", () => response.writeHead(502).end());
    request.pipe(upstream);
  });
}

async function main() {
  assert.equal(process.env.GITHUB_ACTIONS, "true");
  assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
  const lab = process.env.VERA_STAGING_LAB;
  assert.ok(lab);
  const tls = { key: fs.readFileSync(path.join(lab, "key.pem")), cert: fs.readFileSync(path.join(lab, "cert.pem")) };
  const config = JSON.parse(execFileSync("npx", ["--yes", "supabase@2.121.0", "status", "-o", "json"], {
    encoding: "utf8", stdio: ["ignore", "pipe", "ignore"]
  }));
  const api = new URL(config.API_URL);
  assert.equal(api.origin, "http://127.0.0.1:54321");
  assert.ok(config.SERVICE_ROLE_KEY);

  const users = query(`insert into public.vera_users (username,email,name,password_hash,role,status)
    select 'load_' || id, 'load_' || id || '@example.test', 'Carga ' || id, 'disabled-password', 'DIRECTOR', 'ACTIVE'
    from generate_series(1,250) as id returning id`).split("\n").map(Number);
  assert.equal(users.length, 250);
  assert.equal(new Set(users).size, 250);
  query(`insert into public.vera_audit_proposals (id,payload)
    select 'QA-AUD-' || id, jsonb_build_object('id','QA-AUD-' || id, 'title','Auditoría ' || id,
      'area','Pruebas', 'status','ACTIVE', 'quarter','Q4', 'year',2026)
    from generate_series(1,100) as id`);
  query(`insert into public.vera_risks (id,payload)
    select 'QA-RSK-' || id, jsonb_build_object('id','QA-RSK-' || id, 'title','Riesgo ' || id,
      'area','Pruebas', 'linkedAuditId','QA-AUD-' || id, 'likelihood',3, 'impact',4,
      'methodId','vera-5x5-baseline-v1','assessmentStage','INHERENT','matrixVersion','vera-risk-matrix-1.0.0','level','Alto')
    from generate_series(1,100) as id`);

  const dbProxy = forward(Number(api.port), tls);
  const secret = randomBytes(48).toString("hex");
  const sessions = users.map((id) => jwt.sign({ id, role: "DIRECTOR" }, secret, { expiresIn: "10m" }));
  Object.assign(process.env, {
    JWT_SECRET: secret,
    SUPABASE_URL: await listen(dbProxy),
    SUPABASE_SERVICE_ROLE_KEY: config.SERVICE_ROLE_KEY,
    VERA_USER_STORE: "supabase", VERA_PLANNING_STORE: "supabase", VERA_RISK_CONTROL_STORE: "supabase",
    VERA_EVIDENCE_COMMENT_STORE: "supabase"
  });

  const app = require("../backend/server");
  const apiServer = app.listen(0, address);
  await new Promise((resolve, reject) => apiServer.once("error", reject).once("listening", resolve));
  const frontProxy = forward(apiServer.address().port, tls);
  try {
    const origin = await listen(frontProxy);
    const endpoint = `${origin}/api/dashboard`;
    const unauthenticated = await fetch(endpoint);
    assert.equal(unauthenticated.status, 401);
    await unauthenticated.arrayBuffer();
    const authenticated = await fetch(endpoint, { headers: { Authorization: `Bearer ${sessions[0]}` } });
    assert.equal(authenticated.status, 200);
    assert.equal((await authenticated.json()).metrics.total, 100);

    console.log("Staging ready: 250 synthetic accounts, 100 audits, 100 risks, global rate limit enabled.");
    const worker = spawn("k6", ["run", "performance/dashboard-load.js"], {
      stdio: "inherit",
      env: {
        PATH: process.env.PATH, SSL_CERT_FILE: process.env.SSL_CERT_FILE,
        VERA_STAGING_URL: origin, VERA_LOAD_TEST_ALLOWED_HOST: new URL(origin).host,
        VERA_LOAD_TEST_SESSIONS: JSON.stringify(sessions), VERA_LOAD_TEST_PROFILE: "isolated-bursts",
        VERA_TEST_COMMIT: process.env.GITHUB_SHA, VERA_TEST_RUN_ID: process.env.GITHUB_RUN_ID
      }
    });
    process.exitCode = await new Promise((resolve, reject) => {
      worker.once("error", reject);
      worker.once("exit", (code) => resolve(code ?? 1));
    });
  } finally {
    for (const server of [frontProxy, apiServer, dbProxy]) {
      server.close();
      server.closeAllConnections();
    }
  }
}

main().catch((error) => {
  console.error("Staging rehearsal failed during setup or execution:", error.message);
  process.exit(1);
});
