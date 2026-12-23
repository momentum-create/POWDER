import type { Page } from "@playwright/test";

export const PREVIEW_RESORT_ID = 1;

export async function pointerClickResortPin(page: Page, resortId = PREVIEW_RESORT_ID) {
  const pt = await page.evaluate((id) => {
    // @ts-expect-error app globals
    const r = RESORT_MAP[id];
    // @ts-expect-error app globals
    const p = map.latLngToContainerPoint([r.lat, r.lng]);
    // @ts-expect-error app globals
    const rect = map.getContainer().getBoundingClientRect();
    return { x: rect.left + p.x, y: rect.top + p.y };
  }, resortId);
  await page.mouse.click(pt.x, pt.y);
}

/** Leaflet map click (dismiss preview) away from pin. */
export async function mapBlankClick(page: Page) {
  await page.evaluate(() => {
    // @ts-expect-error app globals
    const ll = map.containerPointToLatLng(L.point(40, 280));
    // @ts-expect-error app globals
    map.fire("click", { latlng: ll });
  });
}

/** Pointer on pin; if nothing opens, fall back to Leaflet marker click (desktop hit-target). */
export async function activateResortPin(page: Page, resortId = PREVIEW_RESORT_ID) {
  await pointerClickResortPin(page, resortId);
  await page.waitForTimeout(150);
  const state = await page.evaluate((id) => {
    // @ts-expect-error app globals
    const previewOpen = typeof mapPinPreviewId !== "undefined" && mapPinPreviewId === id;
    const sheet = document.getElementById("map-detail-sheet");
    const sheetOpen = !!(sheet && sheet.classList.contains("map-detail-sheet--open"));
    const popupOpen = !!document.querySelector(".leaflet-popup");
    return { previewOpen, sheetOpen, popupOpen };
  }, resortId);
  if (!state.previewOpen && !state.sheetOpen && !state.popupOpen) {
    await page.evaluate((id) => {
      // @ts-expect-error app globals
      if (!markers[id]) throw new Error("marker missing for " + id);
      // @ts-expect-error app globals
      markers[id].fire("click");
    }, resortId);
  }
}