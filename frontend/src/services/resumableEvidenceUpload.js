import * as tus from "tus-js-client";
import { notifyDataChanged } from "./dataChange.js";

const request = async (path, token, options = {}) => {
  const response = await fetch(
    `/api/evidence/uploads/tus${path}`,
    {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...options.headers
      }
    }
  );

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      body.message || "No se pudo completar la carga."
    );
    error.status = response.status;
    throw error;
  }

  return body;
};

const createIdentity = async (details, file, userId) => {
  const value = JSON.stringify([
    String(userId),
    file.name,
    file.size,
    file.lastModified,
    details.entityType,
    details.entityId
  ]);

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );

  return [...new Uint8Array(digest)]
    .map((part) => part.toString(16).padStart(2, "0"))
    .join("");
};

export const uploadResumableEvidence = async (
  details,
  file,
  mime,
  token,
  { onProgress, signal } = {}
) => {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      "La carga requiere una conexión segura."
    );
  }

  const userId = JSON.parse(
    localStorage.getItem("user") || "null"
  )?.id;

  if (!userId) {
    throw new Error(
      "Inicia sesión de nuevo para cargar archivos."
    );
  }

  const identity = await createIdentity(
    details,
    file,
    userId
  );

  const key = `vera:tus-upload:${identity}`;

  let session = null;

  const savedId = localStorage.getItem(key);

  if (savedId) {
    try {
      session = await request(
        `/${encodeURIComponent(savedId)}`,
        token,
        { signal }
      );

      if (!session.upload) {
        session = null;
        localStorage.removeItem(key);
      }
    } catch (error) {
      if (![404, 410].includes(error.status)) {
        throw error;
      }

      localStorage.removeItem(key);
    }
  }

  if (
    session &&
    (
      session.size !== file.size ||
      session.mime !== mime
    )
  ) {
    localStorage.removeItem(key);
    session = null;
  }

  if (!session) {
    session = await request("", token, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...details,
        mime,
        size: file.size
      })
    });

    localStorage.setItem(key, session.id);
  }

  if (session.uploaded) {
    const result = await request(
      `/${encodeURIComponent(session.id)}/finish`,
      token,
      { method: "POST", signal }
    );

    localStorage.removeItem(key);
    notifyDataChanged();

    return result;
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const finish = async () => {
      if (settled) return;

      try {
        const result = await request(
          `/${encodeURIComponent(session.id)}/finish`,
          token,
          { method: "POST", signal }
        );

        settled = true;
        signal?.removeEventListener("abort", abort);

        localStorage.removeItem(key);
        notifyDataChanged();

        resolve(result);
      } catch (error) {
        settled = true;
        signal?.removeEventListener("abort", abort);
        error.resumable = true;
        reject(error);
      }
    };

    const upload = new tus.Upload(file, {
      endpoint: session.upload.endpoint,

      headers: {
        "x-signature": String(session.upload.token),
        "x-upsert": "false"
      },

      metadata: {
        bucketName: session.upload.bucket,
        objectName: session.upload.path,
        contentType: mime,
        cacheControl: "3600"
      },

      chunkSize: 6 * 1024 * 1024,

      uploadDataDuringCreation: true,

      removeFingerprintOnSuccess: false,

      retryDelays: [
        0,
        3000,
        5000,
        10000,
        20000
      ],

      fingerprint: async (selectedFile) => [
        "vera-tus",
        session.id,
        selectedFile.name,
        selectedFile.size,
        selectedFile.lastModified
      ].join("-"),

      onProgress: (uploaded, total) => {
        onProgress?.(
          Math.round((uploaded / total) * 100)
        );
      },

      onError: (error) => {
        if (settled) return;

        settled = true;
        signal?.removeEventListener("abort", abort);

        error.resumable = true;
        reject(error);
      },

      onSuccess: finish
    });

    const abort = () => {
      upload.abort();
      if (settled) return;

      settled = true;
      reject(
        new DOMException("Carga cancelada.", "AbortError")
      );
    };

    if (signal?.aborted) {
      abort();
      return;
    }

    signal?.addEventListener("abort", abort, {
      once: true
    });

    upload.findPreviousUploads()
      .then((previousUploads) => {
        if (settled) return;

        if (previousUploads.length > 0) {
          upload.resumeFromPreviousUpload(
            previousUploads[0]
          );
        }

        upload.start();
      })
      .catch((error) => {
        if (settled) return;

        settled = true;
        signal?.removeEventListener("abort", abort);
        reject(error);
      });
  });
};