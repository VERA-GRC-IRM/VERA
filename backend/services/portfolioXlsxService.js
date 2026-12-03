const { CSV_COLUMNS, reportRowValues } = require("./portfolioReportService");
const { METHOD_ID } = require("../config/riskCalculationMethod");
const BI_CONTRACT_VERSION = 1;

const COLORS = Object.freeze({
  navy: "143A48", green: "16815F", light: "EAF2F3", pale: "F5F8F9",
  white: "FFFFFF", text: "263B46", muted: "60747D", border: "D8E2E5",
  low: "E5F4EB", moderate: "FFF2D5", high: "FCE6E3", critical: "7D2830"
});

const FILTER_LABELS = Object.freeze({
  q: "Búsqueda", status: "Estado", risk: "Prioridad de auditoría", type: "Tipo",
  quarter: "Trimestre", year: "Año", responsibleId: "Responsable (ID)", orgUnitId: "Unidad (ID)"
});

const safeExcelValue = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const text = String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/gu, "");
  return /^[\s]*[=+\-@]/u.test(text) ? `'${text}` : text;
};

const styleTitle = (sheet, title, description, columnCount) => {
  sheet.mergeCells(1, 1, 1, columnCount);
  sheet.mergeCells(2, 1, 2, columnCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: "Aptos Display", size: 18, bold: true, color: { argb: `FF${COLORS.white}` } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.navy}` } };
  titleCell.alignment = { vertical: "middle", indent: 1 };
  const descriptionCell = sheet.getCell(2, 1);
  descriptionCell.value = description;
  descriptionCell.font = { name: "Aptos", size: 10, color: { argb: `FF${COLORS.muted}` } };
  descriptionCell.alignment = { vertical: "middle", wrapText: true, indent: 1 };
  sheet.getRow(1).height = 34;
  sheet.getRow(2).height = 30;
  sheet.getRow(3).height = 9;
};

const styleSection = (row) => {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: `FF${COLORS.white}` } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.green}` } };
    cell.alignment = { vertical: "middle" };
  });
};

const styleKpiCard = (sheet, startColumn, endColumn, label, value, numberFormat = "0") => {
  sheet.mergeCells(7, startColumn, 7, endColumn);
  sheet.mergeCells(8, startColumn, 8, endColumn);
  const labelCell = sheet.getCell(7, startColumn);
  labelCell.value = label.toLocaleUpperCase("es-MX");
  labelCell.font = { name: "Aptos", size: 9, bold: true, color: { argb: `FF${COLORS.white}` } };
  labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.navy}` } };
  labelCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  const valueCell = sheet.getCell(8, startColumn);
  valueCell.value = safeExcelValue(value);
  valueCell.numFmt = numberFormat;
  valueCell.font = { name: "Aptos Display", size: 21, bold: true, color: { argb: `FF${COLORS.navy}` } };
  valueCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.light}` } };
  valueCell.alignment = { vertical: "middle", horizontal: "center" };
  for (let column = startColumn; column <= endColumn; column += 1) {
    for (const rowIndex of [7, 8]) {
      sheet.getCell(rowIndex, column).border = {
        top: { style: "thin", color: { argb: `FF${COLORS.white}` } },
        bottom: { style: "thin", color: { argb: `FF${COLORS.white}` } },
        left: { style: "thin", color: { argb: `FF${COLORS.white}` } },
        right: { style: "thin", color: { argb: `FF${COLORS.white}` } }
      };
    }
  }
};

const styleMetaPair = (sheet, rowIndex, labelColumn, valueStart, valueEnd, label, value) => {
  sheet.mergeCells(rowIndex, labelColumn, rowIndex, labelColumn + 1);
  sheet.mergeCells(rowIndex, valueStart, rowIndex, valueEnd);
  const labelCell = sheet.getCell(rowIndex, labelColumn);
  labelCell.value = label;
  labelCell.font = { name: "Aptos", size: 9, bold: true, color: { argb: `FF${COLORS.navy}` } };
  labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.light}` } };
  labelCell.alignment = { vertical: "middle", indent: 1 };
  const valueCell = sheet.getCell(rowIndex, valueStart);
  valueCell.value = safeExcelValue(value);
  valueCell.font = { name: "Aptos", size: 9, color: { argb: `FF${COLORS.text}` } };
  valueCell.alignment = { vertical: "middle", wrapText: true, indent: 1 };
};

const levelFill = (value) => ({
  Bajo: COLORS.low, Moderado: COLORS.moderate, Medio: COLORS.moderate,
  Alto: COLORS.high, Crítico: COLORS.critical, Critico: COLORS.critical
}[String(value || "").trim()] || null);

const addDetailSheet = (workbook, { sheetName, tableName, title, description, headers, widths, rows,
  numberFormats = {}, levelColumns = [] }) => {
  const sheet = workbook.addWorksheet(sheetName, { properties: { tabColor: COLORS.green } });
  sheet.views = [{ state: "frozen", xSplit: 2, ySplit: 4, showGridLines: false }];
  sheet.columns = headers.map((header, index) => ({ width: widths[index] || Math.min(36, Math.max(14, header.length + 3)) }));
  styleTitle(sheet, title, description, headers.length);
  sheet.addTable({
    name: tableName, ref: "A4", headerRow: true, totalsRow: false,
    style: { theme: "TableStyleMedium2", showRowStripes: true },
    columns: headers.map((name) => ({ name })),
    rows: rows.map((row) => row.map(safeExcelValue))
  });
  const header = sheet.getRow(4);
  header.height = 32;
  header.eachCell((cell) => {
    cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: `FF${COLORS.white}` } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.navy}` } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = { bottom: { style: "medium", color: { argb: `FF${COLORS.green}` } } };
  });
  for (let rowIndex = 5; rowIndex <= sheet.rowCount; rowIndex += 1) {
    const row = sheet.getRow(rowIndex);
    row.height = 34;
    row.alignment = { vertical: "top", wrapText: true };
    for (const column of levelColumns) {
      const cell = row.getCell(column);
      const fill = levelFill(cell.value);
      if (fill) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${fill}` } };
        cell.font = { name: "Aptos", size: 10, bold: true,
          color: { argb: fill === COLORS.critical ? `FF${COLORS.white}` : `FF${COLORS.text}` } };
      }
    }
    for (const [column, format] of Object.entries(numberFormats)) row.getCell(Number(column)).numFmt = format;
  }
  if (rows.length === 0) {
    sheet.mergeCells(5, 1, 5, headers.length);
    const empty = sheet.getCell(5, 1);
    empty.value = "Sin registros para los filtros seleccionados.";
    empty.font = { name: "Aptos", size: 11, italic: true, color: { argb: `FF${COLORS.muted}` } };
    empty.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.pale}` } };
    empty.alignment = { vertical: "middle", indent: 1 };
    sheet.getRow(5).height = 30;
  }
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, rows.length + 4), column: headers.length } };
  sheet.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return sheet;
};

const addBiTable = (workbook, sheetName, tableName, headers, rows) => {
  const sheet = workbook.addWorksheet(sheetName, { properties: { tabColor: COLORS.muted } });
  sheet.views = [{ state: "frozen", ySplit: 1, showGridLines: false }];
  sheet.columns = headers.map((header) => ({ width: Math.min(36, Math.max(15, header.length + 4)) }));
  sheet.addTable({ name: tableName, ref: "A1", headerRow: true, totalsRow: false,
    style: { theme: "TableStyleMedium2", showRowStripes: true },
    columns: headers.map((name) => ({ name })), rows: rows.map((row) => row.map(safeExcelValue)) });
  sheet.getRow(1).height = 28;
  sheet.getRow(1).eachCell((cell) => {
    cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: `FF${COLORS.white}` } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.navy}` } };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
  for (let index = 2; index <= sheet.rowCount; index += 1) sheet.getRow(index).alignment = { vertical: "top", wrapText: true };
};

const reportToXlsx = async (report) => {
  const ExcelJS = require("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "VERA";
  workbook.subject = "Datos visibles para la cuenta autenticada";
  workbook.title = "VERA | Reporte del portafolio";
  workbook.created = new Date(report.asOf);
  workbook.modified = new Date(report.asOf);

  workbook.views = [{ activeTab: 0, firstSheet: 0, visibility: "visible" }];
  const summary = workbook.addWorksheet("Resumen ejecutivo", { properties: { tabColor: COLORS.green } });
  summary.views = [{ state: "frozen", ySplit: 5, showGridLines: false }];
  summary.columns = Array.from({ length: 8 }, (_, index) => ({ width: index % 2 === 0 ? 18 : 13 }));
  styleTitle(summary, "VERA | Reporte del portafolio",
    "Indicadores y registros preparados con el alcance visible para tu cuenta.", 8);
  summary.mergeCells("A4:H4");
  summary.getCell("A4").value = "CORTE DEL INFORME";
  styleSection(summary.getRow(4));
  styleMetaPair(summary, 5, 1, 3, 4, "Generado", report.asOf);
  styleMetaPair(summary, 5, 5, 7, 8, "Alcance", report.scope);
  summary.getRow(5).height = 36;
  styleKpiCard(summary, 1, 2, "Auditorías", report.indicators.audits);
  styleKpiCard(summary, 3, 4, "Riesgos", report.indicators.risks);
  styleKpiCard(summary, 5, 6, "Controles", report.indicators.controls);
  styleKpiCard(summary, 7, 8, "Hallazgos", report.indicators.findings);
  summary.getRow(6).height = 8;
  summary.getRow(7).height = 25;
  summary.getRow(8).height = 42;
  summary.mergeCells("A10:H10");
  summary.getCell("A10").value = "OTROS INDICADORES";
  styleSection(summary.getRow(10));
  const secondaryMetrics = [
    ["Evidencias", report.indicators.evidence, "0"],
    ["Horas planeadas", report.indicators.plannedHours, "#,##0.00"],
    ["Horas ejecutadas", report.indicators.executedHours, "#,##0.00"],
    ["Auditorías con horas", report.indicators.auditsWithExecutedHours ?? 0, "0"]
  ];
  secondaryMetrics.forEach(([label, value, format], index) => {
    const startColumn = index * 2 + 1;
    summary.mergeCells(11, startColumn, 11, startColumn + 1);
    summary.mergeCells(12, startColumn, 12, startColumn + 1);
    const labelCell = summary.getCell(11, startColumn);
    labelCell.value = label;
    labelCell.font = { name: "Aptos", size: 9, bold: true, color: { argb: `FF${COLORS.navy}` } };
    labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${COLORS.light}` } };
    labelCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    const valueCell = summary.getCell(12, startColumn);
    valueCell.value = safeExcelValue(value);
    valueCell.numFmt = format;
    valueCell.font = { name: "Aptos", size: 15, bold: true, color: { argb: `FF${COLORS.navy}` } };
    valueCell.alignment = { horizontal: "center", vertical: "middle" };
  });
  summary.getRow(11).height = 25;
  summary.getRow(12).height = 32;
  summary.mergeCells("A14:H14");
  summary.getCell("A14").value = "FILTROS APLICADOS";
  styleSection(summary.getRow(14));
  const filters = Object.entries(report.filters || {}).filter(([, value]) => value !== "");
  const filterRows = filters.length ? Math.ceil(filters.length / 2) : 1;
  for (let index = 0; index < filterRows; index += 1) {
    const rowIndex = 15 + index;
    const left = filters[index * 2];
    const right = filters[index * 2 + 1];
    styleMetaPair(summary, rowIndex, 1, 3, 4,
      left ? (FILTER_LABELS[left[0]] || left[0]) : "Filtros", left ? left[1] : "Sin filtros adicionales");
    if (right) styleMetaPair(summary, rowIndex, 5, 7, 8, FILTER_LABELS[right[0]] || right[0], right[1]);
    summary.getRow(rowIndex).height = 30;
  }
  const guideTitleRow = 16 + filterRows;
  summary.mergeCells(guideTitleRow, 1, guideTitleRow, 8);
  summary.getCell(guideTitleRow, 1).value = "CÓMO USAR ESTE LIBRO";
  styleSection(summary.getRow(guideTitleRow));
  const guideNotes = [
    "Cada pestaña de detalle incluye una tabla con filtros para ordenar y analizar sus registros.",
    "El archivo conserva los filtros seleccionados y solo incluye información visible para tu cuenta.",
    "La hoja Auditorías incluye un resumen de relaciones; las demás pestañas muestran cada registro relacionado.",
    "Evidencias exporta metadatos. Los archivos originales permanecen en el almacenamiento privado de VERA."
  ];
  guideNotes.forEach((note, index) => {
    const rowIndex = guideTitleRow + index + 1;
    summary.mergeCells(rowIndex, 1, rowIndex, 8);
    const cell = summary.getCell(rowIndex, 1);
    cell.value = `•  ${note}`;
    cell.font = { name: "Aptos", size: 10, color: { argb: `FF${COLORS.text}` } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: index % 2 ? `FF${COLORS.white}` : `FF${COLORS.pale}` } };
    cell.alignment = { vertical: "middle", wrapText: true, indent: 1 };
    summary.getRow(rowIndex).height = 27;
  });
  const sheetsRow = guideTitleRow + guideNotes.length + 1;
  summary.mergeCells(sheetsRow, 1, sheetsRow, 8);
  summary.getCell(sheetsRow, 1).value = `Hojas de análisis: Auditorías · Riesgos · Controles · Hallazgos · Evidencias. Las hojas BI_* conservan el formato de integración para Power BI (contrato ${BI_CONTRACT_VERSION}).`;
  summary.getCell(sheetsRow, 1).font = { name: "Aptos", size: 9, color: { argb: `FF${COLORS.muted}` }, italic: true };
  summary.getCell(sheetsRow, 1).alignment = { wrapText: true, vertical: "middle", indent: 1 };
  summary.getRow(sheetsRow).height = 32;
  summary.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 1,
    printArea: `A1:H${sheetsRow}`, margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } };
  summary.headerFooter.oddFooter = "VERA  |  Reporte autorizado  |  Página &P de &N";

  addDetailSheet(workbook, {
    sheetName: "Auditorías", tableName: "VERA_Audit_Detail", title: "Auditorías",
    description: `${report.rows.length} expediente(s). Las columnas de relación resumen los registros vinculados visibles.`,
    headers: CSV_COLUMNS,
    widths: [18, 34, 18, 22, 28, 16, 42, 25, 13, 10, 16, 16, 16, 13, 38, 38, 38, 38, 16, 16],
    rows: report.rows.map(reportRowValues), numberFormats: { 10: "0", 14: '0"%"', 19: "0.00", 20: "0.00" }, levelColumns: [13]
  });

  const auditId = (row) => row.audit.id;
  const riskRows = report.rows.flatMap((row) => (row.risks || []).map((risk) => [
    auditId(row), risk.id, risk.title, risk.description, risk.area, risk.level,
    risk.likelihood, risk.impact, risk.methodId === METHOD_ID ? "" : risk.score, risk.methodId, risk.assessmentStage,
    risk.residualAssessment?.residualLevel || "", risk.residualAssessment?.status || "NOT_ASSESSED",
    risk.ownerName, risk.status
  ]));
  addDetailSheet(workbook, {
    sheetName: "Riesgos", tableName: "VERA_Risk_Detail", title: "Riesgos vinculados",
    description: "Detalle de riesgos visibles por auditoría. El residual solo aparece si sus evaluaciones de control están vigentes.",
    headers: ["ID auditoría", "ID riesgo", "Riesgo", "Descripción", "Área", "Nivel calculado",
      "Probabilidad", "Impacto", "Puntuación histórica", "Método", "Etapa", "Nivel residual", "Estado residual", "Responsable", "Estado"],
    widths: [18, 16, 32, 44, 20, 18, 14, 14, 16, 28, 16, 18, 20, 25, 16],
    rows: riskRows, numberFormats: { 7: "0", 8: "0", 9: "0" }, levelColumns: [6, 12]
  });

  const controlRows = report.rows.flatMap((row) => (row.controls || []).map((control) => [
    auditId(row), control.id, control.title, control.description, control.type, control.frequency,
    control.effectiveness, control.ownerName, control.status, (control.riskIds || []).join(", ")
  ]));
  addDetailSheet(workbook, {
    sheetName: "Controles", tableName: "VERA_Control_Detail", title: "Controles vinculados",
    description: "Controles asociados a riesgos visibles en cada expediente.",
    headers: ["ID auditoría", "ID control", "Control", "Descripción", "Tipo", "Frecuencia", "Efectividad", "Responsable", "Estado", "IDs de riesgo"],
    widths: [18, 16, 32, 44, 16, 16, 14, 25, 16, 30], rows: controlRows,
    numberFormats: { 7: "0" }
  });

  const findingRows = report.rows.flatMap((row) => (row.findings || []).map((finding) => [
    auditId(row), finding.id, finding.title, finding.description, finding.rootCause,
    finding.severity, finding.status, finding.responsibleName, finding.dueDate
  ]));
  addDetailSheet(workbook, {
    sheetName: "Hallazgos", tableName: "VERA_Finding_Detail", title: "Hallazgos vinculados",
    description: "Hallazgos visibles asociados a auditorías, riesgos o controles del expediente.",
    headers: ["ID auditoría", "ID hallazgo", "Hallazgo", "Descripción", "Causa raíz", "Severidad", "Estado", "Responsable", "Fecha compromiso"],
    widths: [18, 17, 32, 44, 38, 16, 18, 25, 18], rows: findingRows, levelColumns: [6]
  });

  const evidenceRows = report.rows.flatMap((row) => (row.evidence || []).map((item) => [
    auditId(row), item.id, item.title, item.description, item.evidenceType, item.entityType,
    item.entityId, item.mime, item.size, item.createdAt
  ]));
  addDetailSheet(workbook, {
    sheetName: "Evidencias", tableName: "VERA_Evidence_Detail", title: "Evidencias vinculadas",
    description: "Metadatos de evidencias. El archivo permanece en su almacenamiento privado y no se copia al libro.",
    headers: ["ID auditoría", "ID evidencia", "Evidencia", "Descripción", "Tipo", "Entidad", "ID relacionado", "Formato", "Tamaño (bytes)", "Fecha de registro"],
    widths: [18, 18, 32, 44, 18, 16, 26, 28, 19, 23], rows: evidenceRows, numberFormats: { 9: "#,##0" }
  });

  addBiTable(workbook, "BI_Audits", "VERA_Audits", [
    "audit_id", "title", "status", "area", "org_unit_id", "type", "responsible_id",
    "quarter", "year", "start_date", "end_date", "risk", "progress_pct",
    "planned_hours", "executed_hours"
  ], report.rows.map(({ audit }) => [
    audit.id, audit.title, audit.status, audit.area, audit.orgUnitId, audit.type,
    audit.responsibleId, audit.quarter, audit.year, audit.startDate, audit.endDate,
    audit.risk, audit.progress, audit.plannedHours, audit.executedHours
  ]));
  const relations = [
    ["BI_Risks", "VERA_Risks", ["audit_id", "risk_id", "title", "level"], "risks",
      (id, item) => [id, item.id, item.title, item.level]],
    ["BI_Controls", "VERA_Controls", ["audit_id", "control_id", "title", "effectiveness"], "controls",
      (id, item) => [id, item.id, item.title, item.effectiveness]],
    ["BI_Findings", "VERA_Findings", ["audit_id", "finding_id", "title", "status"], "findings",
      (id, item) => [id, item.id, item.title, item.status]],
    ["BI_Evidence", "VERA_Evidence", ["audit_id", "evidence_id", "title", "entity_type", "created_at"], "evidence",
      (id, item) => [id, item.id, item.title, item.entityType, item.createdAt]]
  ];
  for (const [sheetName, tableName, headers, field, project] of relations) {
    addBiTable(workbook, sheetName, tableName, headers,
      report.rows.flatMap((row) => (row[field] || []).map((item) => project(row.audit.id, item))));
  }
  return workbook.xlsx.writeBuffer();
};

module.exports = { reportToXlsx, BI_CONTRACT_VERSION, safeExcelValue };
