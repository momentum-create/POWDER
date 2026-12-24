import { test, expect } from "@playwright/test";

test("decision card on TOP for today, hidden on yesterday", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#top-ten-list .top-card", { timeout: 60_000 });
  const card = page.locator("#top-ten-list .top-card").first();
  await expect(card.locator("[data-decision-card]")).toBeVisible({ timeout: 90_000 });
  await expect(card.locator(".top-card-decision")).toContainText(/ゲレンデの状況/);
  await expect(card.locator(".top-card-decision")).toContainText(/明朝/);

  const yesterdayChip = page.locator("#top-date-btns .date-btn[data-offset='-1']");
  await yesterdayChip.click();
  await page.waitForSelector("#top-ten-list .top-card", { timeout: 60_000 });
  const cardY = page.locator("#top-ten-list .top-card").first();
  await expect(cardY.locator("[data-decision-card]")).toHaveCount(0);
});