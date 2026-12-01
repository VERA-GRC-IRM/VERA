import { test, expect } from "@playwright/test";

const roles = [
  ["SUPER_ADMIN", 1],
  ["DIRECTOR", 2],
  ["GERENTE", 3],
  ["JEFATURA", 4],
  ["AUDITOR", 5]
];

test("business-context write actions are only shown to Super Admin", async ({ page }) => {
  await page.route("**/api/**", (route) => route.fulfill({
    json: { records: [], units: [], scopes: [], owners: [], grants: [] }
  }));

  for (const [role, id] of roles) {
    await page.addInitScript(({ sessionRole, sessionId }) => {
      localStorage.setItem("token", "e2e-fixture-token");
      localStorage.setItem("user", JSON.stringify({
        id: sessionId, username: "qa", name: "Cuenta de prueba", role: sessionRole
      }));
    }, { sessionRole: role, sessionId: id });
    await page.goto("/mapa-negocio");
    await expect(page.getByRole("heading", { name: "Mapa del negocio" })).toBeVisible();

    for (const label of ["Registrar ámbito", "Añadir al mapa", "Importar catálogo"]) {
      const action = page.getByRole("button", { name: label, exact: true });
      if (role === "SUPER_ADMIN") await expect(action).toBeVisible();
      else await expect(action).toHaveCount(0);
    }
  }
});
