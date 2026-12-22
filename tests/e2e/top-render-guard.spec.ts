import { test, expect } from "@playwright/test";

test("phase3.9: TopRenderGuard coalesces paint and suspend defer", async ({ page }) => {
  await page.goto("/index.html");
  await page.waitForFunction(
    () => typeof (window as any).TopRenderGuard !== "undefined",
  );
  const result = await page.evaluate(() => {
    const G = (window as any).TopRenderGuard;
    if (G.resetForTests) G.resetForTests();
    let runs = 0;
    function paint() {
      if (!G.enterRender()) return;
      try {
        runs++;
        if (runs === 1) paint();
      } finally {
        G.leaveRender();
      }
    }
    (window as any).renderTop10 = paint;
    paint();
    G.suspend();
    const defer =
      typeof (window as any).shouldDeferTop10Render === "function"
        ? (window as any).shouldDeferTop10Render()
        : G.isSuspended();
    G.resume(false);
    return { runs, defer };
  });
  expect(result.runs).toBe(2);
  expect(result.defer).toBe(true);
});