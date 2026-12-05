import { test, expect } from "@playwright/test";
import { stubDashboard, useSession } from "./fixtures.js";

test("búsqueda y apariencia caben en la cabecera sin duplicar el enlace global", async ({ page }) => {
  await useSession(page, "DIRECTOR", 2);
  await stubDashboard(page, "DIRECTOR");
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/dashboard");
    const search = page.getByRole("button", { name: "Buscar en VERA" });
    const appearance = page.locator(".global-shell-header").getByRole("combobox", { name: "Apariencia" });
    await expect(search).toBeVisible();
    await expect(appearance).toBeVisible();
    await expect(page.getByRole("button", { name: "Copiar esta vista" })).toHaveCount(0);
    const searchBox = await search.boundingBox();
    const appearanceBox = await appearance.boundingBox();
    expect(searchBox.x + searchBox.width).toBeLessThan(appearanceBox.x);
    expect(appearanceBox.x + appearanceBox.width).toBeLessThanOrEqual(width);
  }
});
