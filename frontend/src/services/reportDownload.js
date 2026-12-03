export const downloadReportFile = async (url, token, filename, {
  signal, fetchImpl = fetch, documentObject = document, urlObject = URL,
  scheduleRevoke = (callback) => setTimeout(callback, 1000), expectedContentType
} = {}) => {
  const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "No se pudo descargar el reporte.");
  }
  const contentType = response.headers?.get?.("content-type") || "";
  if (expectedContentType && !expectedContentType.test(contentType)) {
    throw new Error("El servidor no devolvió un archivo de reporte válido. No se inició la descarga.");
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error("El reporte llegó vacío. Revisa los filtros o intenta de nuevo.");
  if (signal?.aborted) throw new DOMException("Descarga cancelada.", "AbortError");
  const objectUrl = urlObject.createObjectURL(blob);
  const link = documentObject.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  documentObject.body.appendChild(link);
  try { link.click(); }
  finally {
    link.remove();
    scheduleRevoke(() => urlObject.revokeObjectURL(objectUrl));
  }
};
