import { test, expect } from "@playwright/test";

test("A time-slot card on TOP for today, hidden on yesterday", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#top-ten-list .top-card", { timeout: 90_000 });
  const card = page.locator("#top-ten-list .top-card").first();
  await expect(card.locator("[data-slot-card]")).toBeVisible({ timeout: 90_000 });
  await expect(card.locator(".top-card-slot")).toContainText(/夜の雪|cm|—/);
  await expect(card.locator(".top-card-slot-detail-btn")).toBeVisible();

  const yesterdayChip = page.locator("#top-date-btns .date-btn[data-offset='-1']");
  await yesterdayChip.click();
  await page.waitForSelector("#top-ten-list .top-card", { timeout: 60_000 });
  const cardY = page.locator("#top-ten-list .top-card").first();
  await expect(cardY.locator("[data-slot-card]")).toHaveCount(0);
  await expect(cardY.locator("[data-decision-card]")).toHaveCount(0);
});