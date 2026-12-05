export async function openOfflineSection(page, title) {
  const disclosure = page.locator("details", {
    has: page.locator("summary").filter({ hasText: title })
  });
  const summary = disclosure.locator(":scope > summary");
  await summary.waitFor({ state: "visible" });
  if (await disclosure.getAttribute("open") === null) await summary.click();
}
