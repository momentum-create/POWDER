import { test, expect } from "@playwright/test";

/** Mock JST wall clock and clear TOP prefs so defaultTargetDayOffset applies. */
async function gotoTopWithJstHour(page: import("@playwright/test").Page, hourJst: number) {
  const iso = `2026-12-24T${String(hourJst).padStart(2, "0")}:30:00+09:00`;
  await page.addInitScript((fixedIso) => {
    localStorage.removeItem("powder.targetDateIso");
    localStorage.removeItem("powder.targetDayOffset");
    localStorage.removeItem("powder.topSort");
    localStorage.removeItem("powder.topRegion");
    localStorage.removeItem("powder.targetUserPicked");
    const RealDate = Date;
    const fixedMs = new RealDate(fixedIso).getTime();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Date = class extends RealDate {
      constructor(...args: [] | [string | number | Date]) {
        if (args.length === 0) {
          super(fixedMs);
          return;
        }
        super(...(args as [string | number | Date]));
      }
      static now() {
        return fixedMs;
      }
    };
  }, iso);
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#top-ten-list .top-card", { timeout: 120_000 });
}

test.describe("A persona defaults (mobile)", () => {
  test("18:00 JST → tomorrow + overnight sort; Tateyama off-season absent", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await gotoTopWithJstHour(page, 18);
    await expect(page.locator("#top-date-btns .date-btn[data-offset='1']")).toHaveClass(/active/);
    await expect(page.locator("#top-sort-select")).toHaveValue("overnight");
    const names = await page.locator("#top-ten-list .top-card-name").allTextContents();
    expect(names.some((n) => n.includes("立山山岳"))).toBe(false);
    await page.locator("#btn-top-area").click();
    await page.locator('#top-region-pills button[data-region="shutoken"]').click();
    await page.waitForSelector("#top-ten-list .top-card", { timeout: 60_000 });
    const prefs = await page.locator("#top-ten-list .top-card-pref").allTextContents();
    expect(prefs.length).toBeGreaterThan(0);
    for (const line of prefs.slice(0, 5)) {
      expect(line).toMatch(/東京都|神奈川|群馬|埼玉|栃木|茨城|千葉|新潟|長野/);
    }
  });

  test("04:00 JST → today as default day", async ({ page }) => {
    await gotoTopWithJstHour(page, 4);
    await expect(page.locator("#top-date-btns .date-btn[data-offset='0']")).toHaveClass(/active/);
  });

  test("tomorrow: powder sort sticks after change (not forced back to overnight)", async ({
    page,
  }) => {
    await gotoTopWithJstHour(page, 18);
    await page.locator("#top-date-btns .date-btn[data-offset='1']").click();
    await page.locator("#top-sort-select").selectOption("powder");
    await expect(page.locator("#top-sort-select")).toHaveValue("powder");
    await page.locator("#btn-top-refresh").click();
    await expect(page.locator("#top-sort-select")).toHaveValue("powder");
  });
});