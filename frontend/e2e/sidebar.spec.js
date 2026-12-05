import { test, expect } from "@playwright/test";
import { stubDashboard, useSession } from "./fixtures.js";

const roleModuleAccess = [
  { role: "SUPER_ADMIN", id: 1, planning: true, users: true, aiQuality: true },
  { role: "DIRECTOR", id: 2, planning: true, users: true, aiQuality: false },
  { role: "GERENTE", id: 3, planning: true, users: false, aiQuality: false },
  { role: "JEFATURA", id: 4, planning: true, users: false, aiQuality: false },
  { role: "AUDITOR", id: 5, planning: false, users: false, aiQuality: false }
];

for (const access of roleModuleAccess) {
  test(`módulos restringidos coinciden con la matriz de ${access.role}`, async ({ page }) => {
    await useSession(page, access.role, access.id);
    await stubDashboard(page, access.role);
    await page.goto("/dashboard");

    const navigation = page.getByRole("navigation", { name: "Módulos principales" });
    for (const moduleName of [
      "Panel de Portafolio", "Mapa del negocio", "Trimestres", "Auditorías activas",
      "Pendientes", "Bitácora", "Asistente de IA", "Sin conexión"
    ]) {
      await expect(navigation.getByRole("button", { name: moduleName })).toHaveCount(1);
    }
    await expect(navigation.getByRole("button", { name: "Planificación" }))
      .toHaveCount(access.planning ? 1 : 0);
    await expect(navigation.getByRole("button", { name: "Usuarios" }))
      .toHaveCount(access.users ? 1 : 0);
    await expect(navigation.getByRole("button", { name: "Calidad de IA" }))
      .toHaveCount(access.aiQuality ? 1 : 0);

    const restrictedPaths = [
      !access.planning && "/planificacion",
      !access.users && "/usuarios",
      !access.aiQuality && "/calidad-ia",
      access.role !== "SUPER_ADMIN" && "/metodos-riesgo"
    ].filter(Boolean);
    for (const path of restrictedPaths) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/dashboard$/);
    }
  });
}

test("sidebar renders each permitted destination once without duplicate React keys", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  await stubDashboard(page, "DIRECTOR");
  const duplicateKeyWarnings = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Encountered two children with the same key")) {
      duplicateKeyWarnings.push(message.text());
    }
  });

  await page.goto("/dashboard");
  const navigation = page.locator(".sidebar nav");
  await expect(navigation.getByRole("button", { name: "Panel de Portafolio", includeHidden: true })).toHaveCount(1);
  await expect(navigation.getByRole("button", { name: "Mapa de controles", includeHidden: true })).toHaveCount(0);
  await expect(navigation.getByRole("button", { name: "Asistente de IA", includeHidden: true })).toHaveCount(1);
  await expect(navigation.getByRole("button", { name: "Usuarios", includeHidden: true })).toHaveCount(1);
  expect(duplicateKeyWarnings).toEqual([]);
});

test("TC-08: el menú abre Planificación desde el panel", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  await stubDashboard(page, "DIRECTOR");
  await page.route("**/api/planning", (route) => route.fulfill({ json: { proposals: [] } }));
  await page.goto("/dashboard");
  const mobileMenu = page.getByRole("button", { name: "Abrir menú de navegación" });
  if (page.viewportSize().width <= 750) {
    await expect(mobileMenu).toBeVisible();
    await mobileMenu.click();
  }
  await page.getByRole("navigation", { name: "Módulos principales" })
    .getByRole("button", { name: "Planificación" }).click();
  await expect(page).toHaveURL(/\/planificacion$/);
  await expect(page.getByRole("heading", { name: "Planificación" })).toBeVisible();
});

test("el menú prepara la siguiente vista antes de hacer clic", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  await stubDashboard(page, "DIRECTOR");
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Panel de Portafolio" })).toBeVisible();

  const mobileMenu = page.getByRole("button", { name: "Abrir menú de navegación" });
  if (await mobileMenu.isVisible()) await mobileMenu.click();
  const planningScript = page.waitForResponse((response) => {
    const { pathname } = new URL(response.url());
    return response.ok() && /\/(?:src\/pages\/Planificacion\.jsx|assets\/Planificacion-[\w-]+\.js)$/u.test(pathname);
  });
  await page.getByRole("navigation", { name: "Módulos principales" })
    .getByRole("button", { name: "Planificación" }).focus();
  await planningScript;
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("TC-09: cerrar sesión borra la sesión local y protege la URL directa", async ({ page }) => {
  await stubDashboard(page, "DIRECTOR");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("token", "e2e-fixture-token");
    localStorage.setItem("user", JSON.stringify({ id: 2, name: "Cuenta de prueba", role: "DIRECTOR" }));
  });
  await page.goto("/dashboard");
  const mobileMenu = page.getByRole("button", { name: "Abrir menú de navegación" });
  if (page.viewportSize().width <= 750) {
    await expect(mobileMenu).toBeVisible();
    await mobileMenu.click();
  }
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => [localStorage.getItem("token"), localStorage.getItem("user")]))
    .toEqual([null, null]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/$/);
});
