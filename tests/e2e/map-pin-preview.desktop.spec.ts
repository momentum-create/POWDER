import { test, expect, type Page } from "@playwright/test";
import { PREVIEW_RESORT_ID, activateResortPin } from "./map-pin-preview-helpers";

const DESKTOP_PIN_ZOOM = 9;

async function enterMapJa(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /マップで全ゲレンデを見る/ }).click();
  await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
}

async function preparePinAtZoom(page: Page, zoom: number, resortId = PREVIEW_RESORT_ID) {
  await page.evaluate(
    async ({ id, z }) => {
      // @ts-expect-error app globals
      await ensureMapInitialized();
      // @ts-expect-error app globals
      const r = RESORT_MAP[id];
      // @ts-expect-error app globals
      map.setView([r.lat, r.lng], z);
      // @ts-expect-error app globals
      ensureMarkerForResort(r);
      // @ts-expect-error app globals
      applyMarkerLayers(getCurrentMapVisibleIds());
      // @ts-expect-error app globals
      map.invalidateSize();
    },
    { id: resortId, z: zoom },
  );
  await page.waitForTimeout(400);
}

test.describe("map pin preview (desktop narrow sheet)", () => {
  test("JA: tooltip binds; pointer click keeps sub-10 zoom", async ({ page }) => {
    await enterMapJa(page);
    await preparePinAtZoom(page, DESKTOP_PIN_ZOOM);
    const tipMeta = await page.evaluate((id) => {
      // @ts-expect-error app globals
      if (!MapPreview.hoverCapable()) return { hover: false };
      // @ts-expect-error app globals
      syncMapMarkerTooltip(markers[id], RESORT_MAP[id]);
      // @ts-expect-error app globals
      const tip = markers[id].getTooltip();
      if (!tip) return { hover: true, bound: false };
      return { hover: true, bound: true, text: String(tip.getContent() || "") };
    }, PREVIEW_RESORT_ID);
    expect(tipMeta.hover).toBe(true);
    expect(tipMeta.bound).toBe(true);
    expect(tipMeta.text?.length).toBeGreaterThan(2);

    const z0 = await page.evaluate(() => {
      // @ts-expect-error app globals
      return map.getZoom();
    });
    await activateResortPin(page, PREVIEW_RESORT_ID);
    await expect(page.locator("#map-detail-sheet")).toHaveClass(/map-detail-sheet--open/);
    const z1 = await page.evaluate(() => {
      // @ts-expect-error app globals
      return map.getZoom();
    });
    expect(z1).toBeCloseTo(z0, 5);
    expect(z1).toBeLessThan(10);
  });

  test("JA: keyboard Enter on marker opens detail without zoom-to-10", async ({ page }) => {
    await enterMapJa(page);
    await preparePinAtZoom(page, DESKTOP_PIN_ZOOM);
    const z0 = await page.evaluate((id) => {
      // @ts-expect-error app globals
      const r = RESORT_MAP[id];
      // @ts-expect-error app globals
      ensureMarkerForResort(r);
      // @ts-expect-error app globals
      const m = markers[id];
      if (!m) throw new Error("marker missing for keyboard");
      m.fire("keypress", {
        originalEvent: new KeyboardEvent("keypress", { key: "Enter", bubbles: true, cancelable: true }),
      });
      // @ts-expect-error app globals
      return map.getZoom();
    }, PREVIEW_RESORT_ID);
    await expect(page.locator("#map-detail-sheet")).toHaveClass(/map-detail-sheet--open/);
    const z1 = await page.evaluate(() => {
      // @ts-expect-error app globals
      return map.getZoom();
    });
    expect(z1).toBeCloseTo(z0, 5);
    expect(z1).toBeLessThan(10);
  });
});

test.describe("map pin preview (desktop wide popup)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("JA: pin click opens popup, zoom stays below 10", async ({ page }) => {
    await enterMapJa(page);
    await preparePinAtZoom(page, DESKTOP_PIN_ZOOM);
    const before = await page.evaluate(() => ({
      // @ts-expect-error app globals
      z: map.getZoom(),
      // @ts-expect-error app globals
      lat: map.getCenter().lat,
      // @ts-expect-error app globals
      lng: map.getCenter().lng,
    }));
    await activateResortPin(page, PREVIEW_RESORT_ID);
    await expect(page.locator(".leaflet-popup")).toBeVisible();
    const after = await page.evaluate(() => ({
      // @ts-expect-error app globals
      z: map.getZoom(),
      // @ts-expect-error app globals
      lat: map.getCenter().lat,
      // @ts-expect-error app globals
      lng: map.getCenter().lng,
    }));
    expect(after.z).toBe(before.z);
    expect(after.z).toBeLessThan(10);
  });
});