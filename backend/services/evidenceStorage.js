const { randomUUID } = require("node:crypto");

const BUCKET = "vera-evidence";
const MAX_BYTES = 50 * 1024 * 1024;
const CHUNK_BYTES = 256 * 1024;
const MIME_EXTENSIONS = {
  "application/pdf": "pdf",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "text/plain": "txt",
  "text/csv": "csv",
};
const { createClient } = require("@supabase/supabase-js");
const getFetch = () => global.fetch;

class EvidenceStorageError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.status = status;
    this.evidenceStorage = true;
  }
}

const config = () => {
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!process.env.SUPABASE_URL || !key) throw new EvidenceStorageError("Falta configurar Supabase Storage para archivos de evidencia.");
  let root;
  try { root = new URL(process.env.SUPABASE_URL); } catch {
    throw new EvidenceStorageError("La URL de Supabase no es válida.");
  }
  if (root.protocol !== "https:") throw new EvidenceStorageError("La URL de Supabase debe usar HTTPS.");
  return { root, key };
};

const getTusEndpoint = (root) => {
  const configured = process.env.SUPABASE_STORAGE_URL;

  if (configured) {
    return `${configured.replace(/\/+$/, "")}/storage/v1/upload/resumable/sign`;
  }

  const storageRoot = new URL(root.origin);

  storageRoot.hostname = storageRoot.hostname.replace(
    /\.supabase\.co$/,
    ".storage.supabase.co"
  );

  return `${storageRoot.origin}/storage/v1/upload/resumable/sign`;
};

const createTusGrant = async (path) => {
  const { root, key } = config();

  // Crear cliente oficial de Supabase
  const supabase = createClient(
    root.origin,
    key,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
      }
    }
  );

  // Generar autorización firmada para TUS
  const { data, error } = await supabase
    .storage
    .from(BUCKET)
    .createSignedUploadUrl(path, {
      upsert: false
    });

  if (error) {
    console.error(
      "[VERA TUS] Error generando autorización:",
      error.message
    );

    throw new EvidenceStorageError(
      "Supabase no pudo generar la autorización TUS."
    );
  }

  // Validar el token
  if (
    !data ||
    typeof data.token !== "string" ||
    data.token.split(".").length !== 3
  ) {
    throw new EvidenceStorageError(
      "Supabase devolvió un token de autorización inválido."
    );
  }

  return {
    endpoint: getTusEndpoint(root),
    bucket: BUCKET,
    path,
    token: data.token
  };
};

const createTusUpload = async ({ entityType, entityId, mime }) => {
  const path = pathFor(entityType, entityId, mime);
  const grant = await createTusGrant(path);

  return grant;
};

const inspectTusUpload = async (file) => {
  if (!validFile(file)) {
    throw new EvidenceStorageError(
      "Archivo de evidencia no válido.",
      400
    );
  }

  const { root, key } = config();

  const url = new URL(
    `/storage/v1/object/${BUCKET}/${file.path}`,
    root
  );

  let response;
  let sample;

  try {
    response = await fetch(url, {
      headers: {
        ...headersFor(key),
        Range: "bytes=0-4095"
      },
      signal: AbortSignal.timeout(15000)
    });

    if (response.status !== 206) {
      await response.body?.cancel();

      throw new Error(
        "Storage no devolvió un fragmento verificable."
      );
    }

    const contentRange = response.headers.get("content-range");

    const match = contentRange?.match(
      /^bytes\s+(\d+)-(\d+)\/(\d+)$/i
    );

    if (!match) {
      await response.body?.cancel();

      throw new Error(
        "Storage devolvió un rango sin tamaño total."
      );
    }

    const start = Number(match[1]);
    const end = Number(match[2]);
    const size = Number(match[3]);

    if (
      start !== 0 ||
      !Number.isSafeInteger(size) ||
      size !== file.size ||
      size < 1 ||
      size > MAX_BYTES
    ) {
      await response.body?.cancel();

      throw new EvidenceStorageError(
        "El tamaño del archivo almacenado no coincide.",
        409
      );
    }

    sample = Buffer.from(await response.arrayBuffer());

    if (
      sample.length === 0 ||
      sample.length !== end - start + 1 ||
      sample.length > 4096 ||
      end >= size
    ) {
      throw new Error(
        "El fragmento recibido no coincide con el rango solicitado."
      );
    }

  } catch (error) {
    if (error.evidenceStorage) {
      throw error;
    }

    throw new EvidenceStorageError(
      "No se pudo verificar el contenido del archivo."
    );
  }

  if (!hasValidSignature(sample, file.mime, { partial: sample.length < size })) {
    throw new EvidenceStorageError(
      "El contenido no coincide con el tipo de archivo.",
      415
    );
  }

  return { ...file, size: file.size };
};

const headersFor = (key) => ({
  apikey: key,
  ...(key.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${key}` })
});

const pathFor = (entityType, entityId, mime) => {
  const extension = MIME_EXTENSIONS[mime];
  if (!extension) throw new EvidenceStorageError("Tipo de archivo no permitido.", 415);
  return `${entityType.toLowerCase()}/${encodeURIComponent(entityId)}/${randomUUID()}.${extension}`;
};

const chunkPath = (sessionId, index, mime) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId) ||
    !Number.isInteger(index) || index < 0 || index >= MAX_BYTES / CHUNK_BYTES ||
    !MIME_EXTENSIONS[mime]) throw new EvidenceStorageError("Parte de archivo no válida.", 400);
  return `uploads/${sessionId}/${index}.${MIME_EXTENSIONS[mime]}`;
};

const uploadChunk = async (sessionId, index, mime, bytes) => {
  const path = chunkPath(sessionId, index, mime);
  if (!Buffer.isBuffer(bytes)) {
    throw new EvidenceStorageError("La parte debe ser binaria.", 400);
  }
  const chunk = Buffer.from(bytes);
  if (chunk.length === 0 || chunk.length > CHUNK_BYTES) {
    throw new EvidenceStorageError("La parte supera el tamaño permitido.", 400);
  }
  const { root, key } = config();
  const url = new URL(`/storage/v1/object/${BUCKET}/${path}`, root);
  let response;
  try {
    response = await fetch(url, {
      method: "POST", headers: {
        ...headersFor(key), "Content-Type": mime, "x-upsert": "false"
      }, body: chunk, signal: AbortSignal.timeout(15_000)
    });
  }
  catch { throw new EvidenceStorageError("No se pudo guardar la parte del archivo."); }
  if (!response.ok) throw new EvidenceStorageError("No se pudo guardar la parte del archivo.", response.status === 409 ? 409 : 503);
  return path;
};

const downloadChunk = async (sessionId, index, mime) => {
  const path = chunkPath(sessionId, index, mime);
  const { root, key } = config();
  const url = new URL(`/storage/v1/object/${BUCKET}/${path}`, root);
  let response;
  try { response = await fetch(url, { headers: headersFor(key), signal: AbortSignal.timeout(15_000) }); }
  catch { throw new EvidenceStorageError("No se pudo leer una parte del archivo."); }
  if (!response.ok || Number(response.headers.get("content-length")) > CHUNK_BYTES) {
    throw new EvidenceStorageError("No se pudo leer una parte del archivo.", response.status === 404 ? 404 : 503);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length === 0 || bytes.length > CHUNK_BYTES) throw new EvidenceStorageError("Parte del archivo incompleta.");
  return bytes;
};

const hasValidSignature = (bytes, mime, { partial = false } = {}) => {
  const data = Buffer.from(bytes);

  // PDF
  if (mime === "application/pdf") {
    return data.subarray(0, 5).toString() === "%PDF-";
  }

  // Word DOCX y Excel XLSX (contenedores ZIP)
  if (
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return data.subarray(0, 4).equals(
      Buffer.from([0x50, 0x4b, 0x03, 0x04])
    );
  }

  // Word DOC y Excel XLS (formato OLE)
  if (
    mime === "application/msword" ||
    mime === "application/vnd.ms-excel"
  ) {
    return data.subarray(0, 8).equals(
      Buffer.from([
        0xD0, 0xCF, 0x11, 0xE0,
        0xA1, 0xB1, 0x1A, 0xE1
      ])
    );
  }

  // PNG
  if (mime === "image/png") {
    return data.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    );
  }

  // JPEG
  if (mime === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }

  // WebP
  if (mime === "image/webp") {
    return data.subarray(0, 4).toString() === "RIFF" &&
      data.subarray(8, 12).toString() === "WEBP";
  }

  // Text + csv
  if (mime === "text/plain" || mime === "text/csv") {
    if (data.length === 0 || data.includes(0)) return false;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    const isValid = (buf) => {
      try { decoder.decode(buf); return true; } catch { return false; }
    };

    if (isValid(data)) return true;
    if (!partial) return false;

    for (let trim = 1; trim <= 3 && trim < data.length; trim += 1) {
      const tailStart = data.length - trim;
      if (data[tailStart] >= 0xc0 && isValid(data.subarray(0, tailStart))) {
        return true;
      }
    }
    return false;
  }
  return false;
};

const upload = async ({ entityType, entityId, mime, bytes }) => {
  if (!Buffer.isBuffer(bytes)) {
    throw new EvidenceStorageError("El cuerpo debe ser un archivo binario.", 400);
  }
  const fileBytes = Buffer.from(bytes);
  if (fileBytes.length === 0 || fileBytes.length > MAX_BYTES) {
    throw new EvidenceStorageError("El archivo debe tener entre 1 byte y 50 MB.", 400);
  }
  if (!hasValidSignature(fileBytes, mime)) throw new EvidenceStorageError("El contenido no coincide con el tipo de archivo.", 415);
  const path = pathFor(entityType, entityId, mime);
  const { root, key } = config();
  const url = new URL(`/storage/v1/object/${BUCKET}/${path}`, root);
  let response;
  try {
    response = await getFetch()(url, {
      method: "POST", headers: { ...headersFor(key), "Content-Type": mime, "cache-control": "max-age=3600", "x-upsert": "false" },
      body: fileBytes, signal: AbortSignal.timeout(15_000)
    });
  } catch (error) {
  console.error("[VERA EvidenceStorage] Error original en upload:", {
    message: error.message,
    stack: error.stack,
    cause: error.cause
  });

  throw new EvidenceStorageError(
    "No se pudo conectar con el almacén de archivos.",
    503
  );
}
  if (!response.ok) throw new EvidenceStorageError("El almacén de archivos rechazó la carga.");
  return { bucket: BUCKET, path, mime, size: fileBytes.length };
};

const remove = async (file) => {
  const { root, key } = config();
  const url = new URL(`/storage/v1/object/${BUCKET}`, root);
  const response = await fetch(url, {
    method: "DELETE", headers: { ...headersFor(key), "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: [file.path] }), signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok && response.status !== 404) {
    throw new EvidenceStorageError("No se pudo retirar un archivo sin metadatos.")
  };
};

const removeChunks = async (sessionId, count, mime) => {
  if (!Number.isInteger(count) || count < 1 || count > MAX_BYTES / CHUNK_BYTES) {
    throw new EvidenceStorageError("Cantidad de partes no válida.", 400);
  }
  const prefixes = Array.from({ length: count }, (_, index) => chunkPath(sessionId, index, mime));
  const { root, key } = config();
  const url = new URL(`/storage/v1/object/${BUCKET}`, root);
  const response = await fetch(url, {
    method: "DELETE", headers: {
      ...headersFor(key), "Content-Type": "application/json"
    }, body: JSON.stringify({ prefixes }), signal: AbortSignal.timeout(15_000)
  });
  if (!response.ok) throw new EvidenceStorageError("No se pudieron retirar las partes temporales.");
};

const validFile = (file) => file && file.bucket === BUCKET &&
  /^(risk|control|audit|ai)\/[^/]+\/[0-9a-f-]{36}\.(pdf|xls|xlsx|doc|docx|png|jpg|webp|csv|txt)$/.test(file.path) &&
  MIME_EXTENSIONS[file.mime] && file.path.endsWith(`.${MIME_EXTENSIONS[file.mime]}`);

const downloadBytes = async (file) => {
  if (!validFile(file)) throw new EvidenceStorageError("Archivo de evidencia no válido.", 400);
  const { root, key } = config();
  const url = new URL(`/storage/v1/object/${BUCKET}/${file.path}`, root);
  let response;
  try { response = await fetch(url, { headers: headersFor(key), signal: AbortSignal.timeout(15_000) }); }
  catch { throw new EvidenceStorageError("No se pudo conectar con el almacén de archivos."); }
  if (!response.ok || Number(response.headers.get("content-length")) > MAX_BYTES) {
    throw new EvidenceStorageError("No se pudo leer el archivo privado.");
  }
  let bytes;
  try { bytes = Buffer.from(await response.arrayBuffer()); }
  catch { throw new EvidenceStorageError("No se pudo leer el archivo privado."); }
  if (bytes.length === 0 || bytes.length > MAX_BYTES || !hasValidSignature(bytes, file.mime)) {
    throw new EvidenceStorageError("El archivo privado no coincide con sus metadatos.");
  }
  return bytes;
};

const signedDownloadUrl = async (file) => {
  if (!validFile(file)) {
    throw new EvidenceStorageError("Archivo de evidencia no válido.", 400);
  }
  const { root, key } = config();
  const url = new URL(`/storage/v1/object/sign/${BUCKET}/${file.path}`, root);
  let response;
  try {
    response = await fetch(url, {
      method: "POST", headers: { ...headersFor(key), "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 60 }), signal: AbortSignal.timeout(10_000)
    });
  } catch { throw new EvidenceStorageError("No se pudo conectar con el almacén de archivos."); }
  if (!response.ok) throw new EvidenceStorageError("No se pudo preparar la descarga.");
  const data = await response.json();
  if (typeof data.signedURL !== "string" || !data.signedURL.startsWith(`/object/sign/${BUCKET}/`)) {
    throw new EvidenceStorageError("El almacén devolvió una dirección de descarga no válida.");
  }
  return new URL(`/storage/v1${data.signedURL}`, root).toString();
};

module.exports = {
  MAX_BYTES, CHUNK_BYTES, MIME_EXTENSIONS, EvidenceStorageError, upload, uploadChunk,
  downloadChunk, chunkPath, remove, removeChunks, signedDownloadUrl, downloadBytes,
  createTusUpload, createTusGrant, inspectTusUpload
};
