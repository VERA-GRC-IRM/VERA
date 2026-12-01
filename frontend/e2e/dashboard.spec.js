import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { dashboardSummary, stubDashboard, useSession } from "./fixtures.js";

const selectSection = async (page, name) => {
  const tab = page.getByRole("tab", { name });
  if (await tab.count()) return tab.click();
  return page.getByRole("navigation", { name: "Secciones del panel" })
    .getByRole("link", { name }).click();
};

test("period controls refresh real dashboard scope without changing personal commitments", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  const queries = [];
  await page.route(/\/api\/dashboard(?:\?.*)?$/, (route) => {
    const url = new URL(route.request().url());
    queries.push(url.search);
    const summary = dashboardSummary("DIRECTOR");
    if (url.searchParams.get("period") === "quarter") summary.metrics.total = 1;
    return route.fulfill({ json: summary });
  });
  await page.route("**/api/actions", (route) => route.fulfill({ json: { actions: [] } }));
  await page.goto("/dashboard");
  await expect(page.getByText("REGISTROS VISIBLES", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Panel de Portafolio|Consulta del portafolio/ })).toBeVisible();
  const periodGroup = page.getByRole("group", { name: "Periodo de indicadores" });
  await periodGroup.getByLabel("Periodo").selectOption("quarter");
  await periodGroup.getByLabel("Trimestre").selectOption("Q3");
  await expect.poll(() => queries.some((query) => query.includes("period=quarter") && query.includes("quarter=Q3"))).toBe(true);
  await expect(page.getByText("Los compromisos personales conservan su propio calendario.", { exact: false })).toBeVisible();
  await selectSection(page, /Mis compromisos|Asignado a ti/);
  await expect(page.getByText("No tienes compromisos abiertos asignados en este momento.")).toBeVisible();
  await selectSection(page, "Panorama");
  await periodGroup.getByLabel("Periodo").selectOption("all");
  await expect.poll(() => queries.at(-1)).toBe("");
});

test("director sees portfolio indicators and analysis without decision shortcuts", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  await stubDashboard(page, "DIRECTOR");
  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: /Panel de Portafolio|Consulta del portafolio/ })).toBeVisible();
  await expect(page.getByText("REGISTROS VISIBLES", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Asignado a ti" })).toBeVisible();
  for (const label of ["PROPUESTAS ABIERTAS", "AUDITORÍAS EN CURSO", "RIESGO ALTO", "HALLAZGOS ABIERTOS"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  const sectionTabs = page.getByRole("tablist", { name: "Secciones del panel" }).getByRole("tab");
  if (await sectionTabs.count()) await expect(sectionTabs).toHaveCount(4);
  else {
    await expect(page.getByRole("navigation", { name: "Secciones del panel" }).getByRole("link")).toHaveCount(4);
  }
  await selectSection(page, "Estado y riesgo");
  await expect(page.getByRole("heading", { name: "Registros por estado" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Matriz de riesgo \(P × I\)|Matriz probabilidad × impacto/ })).toBeVisible();
  await expect(page.locator(".dashboard-risk-cell")).toHaveCount(9);
  const quickActions = page.getByRole("navigation", { name: "Acciones rápidas" });
  if (await quickActions.count()) {
    await expect(quickActions.getByRole("link", { name: "Nueva propuesta" })).toHaveCount(0);
    await expect(quickActions.getByRole("link", { name: "Revisar propuestas" })).toHaveCount(0);
  }
});

test("manager sees proposals that need a decision", async ({ page }) => {
  await useSession(page, "GERENTE", 3);
  await stubDashboard(page, "GERENTE");
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /Panel de Portafolio|Seguimiento de planeación/ })).toBeVisible();
  await expect(page.getByText("PENDIENTES DE DECISIÓN", { exact: true })).toBeVisible();
  await selectSection(page, "Por atender");
  await expect(page.getByRole("heading", { name: "Propuestas pendientes de decisión" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver tablero" })).toHaveAttribute("href", "/planificacion");
  await expect(page.getByRole("heading", { name: "Auditoría de prueba" })).toBeVisible();
});

test("auditor sees assigned work without director actions", async ({ page }) => {
  await useSession(page, "AUDITOR", 5);
  await stubDashboard(page, "AUDITOR");
  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: "Mis auditorías asignadas" })).toBeVisible();
  const actions = page.getByRole("navigation", { name: "Acciones rápidas" });
  await expect(actions.getByRole("link", { name: "Nueva propuesta" })).toHaveCount(0);
  await expect(actions.getByRole("link", { name: "Revisar propuestas" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Mis auditorías por atender" })).toBeVisible();
});

test("dashboard has no horizontal overflow on mobile and tablet viewports", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  await stubDashboard(page, "DIRECTOR");

  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Consulta del portafolio" })).toBeVisible();
    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflows, `horizontal overflow at ${viewport.width}px`).toBe(false);
  }
});

test("dashboard has no automated WCAG 2.1 A/AA violations", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  await stubDashboard(page, "DIRECTOR");
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Consulta del portafolio" })).toBeVisible();

  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }))).toEqual([]);
});
