import { test, expect } from "@playwright/test";

test.describe("map pin preview (desktop)", () => {
  test("JA: hover tooltip and pin click keeps sub-10 zoom", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /マップで全ゲレンデを見る/ }).click();
    await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
    const tipMeta = await page.evaluate(async (id) => {
      // @ts-expect-error app globals
      await ensureMapInitialized();
      // @ts-expect-error app globals
      if (!MapPreview.hoverCapable()) return { hover: false };
      // @ts-expect-error app globals
      const r = RESORT_MAP[id];
      // @ts-expect-error app globals
      map.setView([r.lat, r.lng], 6);
      // @ts-expect-error app globals
      ensureMarkerForResort(r);
      // @ts-expect-error app globals
      syncMapMarkerTooltip(markers[id], r);
      // @ts-expect-error app globals
      const tip = markers[id].getTooltip();
      if (!tip) return { hover: true, bound: false };
      // @ts-expect-error app globals
      markers[id].openTooltip();
      const text = String(tip.getContent() || "");
      return { hover: true, bound: true, text };
    }, 1);
    expect(tipMeta.hover).toBe(true);
    expect(tipMeta.bound).toBe(true);
    expect(tipMeta.text?.length).toBeGreaterThan(2);
    const z0 = await page.evaluate(() => {
      // @ts-expect-error app globals
      return map.getZoom();
    });
    await page.evaluate((id) => {
      // @ts-expect-error app globals
      markers[id].fire("click");
    }, 1);
    await expect(page.locator("#map-detail-sheet")).toHaveClass(/map-detail-sheet--open/);
    const z1 = await page.evaluate(() => {
      // @ts-expect-error app globals
      return map.getZoom();
    });
    expect(z1).toBe(z0);
    expect(z1).toBeLessThan(10);
  });
});