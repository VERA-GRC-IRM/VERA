import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { uploadResumableEvidence } from "../src/services/resumableEvidenceUpload.js";

test("TUS: propaga el error offline al crear una sesión", async (context) => {
  const previousFetch = globalThis.fetch;
  const previousStorage = globalThis.localStorage;
  const previousCrypto = globalThis.crypto;

  const entries = new Map();
  const calls = [];

  globalThis.crypto = webcrypto;

  globalThis.localStorage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: (key) => entries.delete(key)
  };

  globalThis.localStorage.setItem(
    "user",
    JSON.stringify({ id: 5 })
  );

  context.after(() => {
    globalThis.fetch = previousFetch;
    globalThis.localStorage = previousStorage;
    globalThis.crypto = previousCrypto;
  });

  const file = new Blob(
    ["contenido de prueba"],
    { type: "text/plain" }
  );

  Object.defineProperties(file, {
    name: { value: "respaldo.txt" },
    lastModified: { value: 1700000000000 }
  });

  const details = {
    title: "Respaldo",
    description: "Documento de control.",
    evidenceType: "DOCUMENT",
    entityType: "RISK",
    entityId: "RSK-1"
  };

  globalThis.fetch = async (url, options) => {
    calls.push({
      url,
      method: options.method || "GET"
    });

    throw new Error("offline");
  };

  await assert.rejects(
    uploadResumableEvidence(
      details,
      file,
      "text/plain",
      "token"
    ),
    /offline/
  );

  assert.equal(calls.length, 1);

  assert.equal(
    calls[0].url,
    "/api/evidence/uploads/tus"
  );

  assert.equal(calls[0].method, "POST");

  assert.equal(
    [...entries.keys()].some(
      (key) => key.startsWith("vera:tus-upload:")
    ),
    false
  );
});

test("TUS: conserva la sesión cuando falla la recuperación por desconexión", async (context) => {
  const previousFetch = globalThis.fetch;
  const previousStorage = globalThis.localStorage;
  const previousCrypto = globalThis.crypto;

  const entries = new Map();
  const calls = [];

  globalThis.crypto = webcrypto;

  globalThis.localStorage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: (key) => entries.delete(key)
  };

  globalThis.localStorage.setItem(
    "user",
    JSON.stringify({ id: 5 })
  );

  context.after(() => {
    globalThis.fetch = previousFetch;
    globalThis.localStorage = previousStorage;
    globalThis.crypto = previousCrypto;
  });

  const file = new Blob(
    ["contenido de prueba"],
    { type: "text/plain" }
  );

  Object.defineProperties(file, {
    name: { value: "respaldo.txt" },
    lastModified: { value: 1700000000000 }
  });

  const details = {
    title: "Respaldo",
    description: "Documento de control.",
    evidenceType: "DOCUMENT",
    entityType: "RISK",
    entityId: "RSK-1"
  };

  const identityValue = JSON.stringify([
    "5",
    file.name,
    file.size,
    file.lastModified,
    details.entityType,
    details.entityId
  ]);

  const digest = await webcrypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(identityValue)
  );

  const identity = [...new Uint8Array(digest)]
    .map((part) => part.toString(16).padStart(2, "0"))
    .join("");

  const key = `vera:tus-upload:${identity}`;

  entries.set(key, "session-1");

  globalThis.fetch = async (url, options) => {
    calls.push({
      url,
      method: options.method || "GET"
    });

    throw new Error("offline");
  };

  await assert.rejects(
    uploadResumableEvidence(
      details,
      file,
      "text/plain",
      "token"
    ),
    /offline/
  );

  assert.equal(
    calls[0].url,
    "/api/evidence/uploads/tus/session-1"
  );

  assert.equal(calls[0].method, "GET");

  assert.equal(
    entries.get(key),
    "session-1"
  );
});