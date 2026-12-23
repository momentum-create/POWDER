import { test, expect, type Page } from "@playwright/test";

async function enterMapJa(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /マップで全ゲレンデを見る/ }).click();
  await expect(page.locator("#view-map")).toBeVisible();
  await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
}

async function prepareResortPin(page: Page, resortId = 1) {
  await page.evaluate(async (id) => {
    // @ts-expect-error app globals
    await ensureMapInitialized();
    // @ts-expect-error app globals
    const r = RESORT_MAP[id];
    if (!r) throw new Error("missing resort " + id);
    // @ts-expect-error app globals
    map.setView([r.lat, r.lng], 10);
    // @ts-expect-error app globals
    ensureMarkerForResort(r);
    // @ts-expect-error app globals
    if (markers[id] && !map.hasLayer(markers[id])) markers[id].addTo(map);
    // @ts-expect-error app globals
    applyMarkerLayers(getCurrentMapVisibleIds());
  }, resortId);
  await page.waitForTimeout(350);
}

async function fireMarkerClick(page: Page, resortId = 1) {
  await page.evaluate((id) => {
    // @ts-expect-error app globals
    const m = markers[id];
    if (!m) throw new Error("marker missing for " + id);
    m.fire("click");
  }, resortId);
}

test.describe("map pin preview (touch)", () => {
  test("JA: tap pin shows preview without detail sheet; detail button opens sheet", async ({
    page,
  }) => {
    await enterMapJa(page);
    await prepareResortPin(page, 1);
    const before = await page.evaluate(() => ({
      // @ts-expect-error app globals
      z: map.getZoom(),
    }));
    await fireMarkerClick(page, 1);
    const preview = page.locator("#map-pin-preview");
    await expect(preview).toBeVisible();
    await expect(page.locator("#map-detail-sheet")).not.toHaveClass(/map-detail-sheet--open/);
    const after = await page.evaluate(() => ({
      // @ts-expect-error app globals
      z: map.getZoom(),
    }));
    expect(after.z).toBe(before.z);
    await page.locator("#map-pin-preview-detail").click();
    await expect(page.locator("#map-detail-sheet")).toHaveClass(/map-detail-sheet--open/);
    await expect(preview).toBeHidden();
  });

  test("EN: tap pin shows preview card", async ({ page }) => {
    await page.goto("/ski-powder-hunter-en.html", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /View all resorts on map/i }).click();
    await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
    await prepareResortPin(page, 1);
    await fireMarkerClick(page, 1);
    await expect(page.locator("#map-pin-preview")).toBeVisible();
    await expect(page.locator("#map-pin-preview-detail")).toHaveText(/View details/i);
  });
});