import { test, expect, type Page } from "@playwright/test";
import {
  PREVIEW_RESORT_ID,
  mapBlankClick,
  pointerClickResortPin,
} from "./map-pin-preview-helpers";

async function enterMapJa(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /マップで全ゲレンデを見る/ }).click();
  await expect(page.locator("#view-map")).toBeVisible();
  await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
}

async function prepareResortPin(page: Page, resortId = PREVIEW_RESORT_ID) {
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
    // @ts-expect-error app globals
    map.invalidateSize();
  }, resortId);
  await page.waitForTimeout(400);
}

async function openPreviewViaPin(page: Page, resortId = PREVIEW_RESORT_ID) {
  await prepareResortPin(page, resortId);
  await pointerClickResortPin(page, resortId);
  await expect(page.locator("#map-pin-preview")).toBeVisible();
}

test.describe("map pin preview (touch)", () => {
  test("JA: pointer tap shows preview; detail button opens sheet", async ({ page }) => {
    await enterMapJa(page);
    await prepareResortPin(page, PREVIEW_RESORT_ID);
    const before = await page.evaluate(() => ({
      // @ts-expect-error app globals
      z: map.getZoom(),
    }));
    await pointerClickResortPin(page, PREVIEW_RESORT_ID);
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

  test("EN: pointer tap shows preview card", async ({ page }) => {
    await page.goto("/ski-powder-hunter-en.html", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /View all resorts on map/i }).click();
    await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
    await openPreviewViaPin(page, PREVIEW_RESORT_ID);
    await expect(page.locator("#map-pin-preview-detail")).toHaveText(/View details/i);
  });

  test("JA: dismiss — map blank tap, Escape, search, layers", async ({ page }) => {
    await enterMapJa(page);
    await openPreviewViaPin(page, PREVIEW_RESORT_ID);
    await mapBlankClick(page);
    await expect(page.locator("#map-pin-preview")).toBeHidden();

    await openPreviewViaPin(page, PREVIEW_RESORT_ID);
    await page.keyboard.press("Escape");
    await expect(page.locator("#map-pin-preview")).toBeHidden();

    await openPreviewViaPin(page, PREVIEW_RESORT_ID);
    await page.locator("#map-search-fab").click();
    await expect(page.locator("#map-search-overlay")).toHaveClass(/is-open/);
    await expect(page.locator("#map-pin-preview")).toBeHidden();
    await page.getByRole("button", { name: /^閉じる$/ }).click();
    await expect(page.locator("#map-search-overlay")).toBeHidden();

    await openPreviewViaPin(page, PREVIEW_RESORT_ID);
    await page.getByRole("button", { name: /レイヤー/ }).click();
    await expect(page.locator("#map-layers-sheet")).toHaveClass(/map-layers-sheet--open/);
    await expect(page.locator("#map-pin-preview")).toBeHidden();
    await page.locator("#map-layers-sheet-close").click();
    await expect(page.locator("#map-layers-sheet")).not.toHaveClass(/map-layers-sheet--open/);
  });
});