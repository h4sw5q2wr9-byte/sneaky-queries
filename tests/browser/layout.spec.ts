import { test, expect } from "@playwright/test";
import { expectScreenFit } from "./helpers";

test("phones in landscape get a rotate notice instead of a squashed game", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("./?lang=en");
  await expect(
    page.getByRole("heading", { name: "Turn your phone upright" }),
  ).toBeVisible();
  await expect(page.locator(".app-shell")).toBeHidden();
  await page.screenshot({ path: "test-results/landscape-phone.png" });
  // Rotating back restores the game where it was.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".app-shell")).toBeVisible();
  await expect(page.locator(".rotate-notice")).toBeHidden();
  await context.close();
});

for (const size of [
  { name: "tablet landscape", width: 1024, height: 768, mobile: true },
  { name: "tablet portrait", width: 768, height: 1024, mobile: true },
  { name: "desktop", width: 1440, height: 900, mobile: false },
])
  test(`${size.name} shows the game centred at a phone-like aspect ratio`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      isMobile: size.mobile,
      hasTouch: size.mobile,
    });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("./?lang=en");
    const shell = await page.locator(".app-shell").boundingBox();
    expect(shell!.height).toBeLessThanOrEqual(size.height);
    expect(shell!.width).toBeGreaterThanOrEqual(355);
    expect(shell!.width / shell!.height).toBeGreaterThan(0.42);
    expect(shell!.width / shell!.height).toBeLessThan(0.52);
    // Centred, with no side panel.
    expect(Math.abs(shell!.x + shell!.width / 2 - size.width / 2)).toBeLessThan(
      2,
    );
    await expect(page.locator(".rotate-notice")).toBeHidden();
    await expect(page.locator(".desktop-aside")).toHaveCount(0);
    await expectScreenFit(page);
    await page
      .getByRole("button", { name: "Pass & Play", exact: true })
      .click();
    await expectScreenFit(page);
    await page.screenshot({
      path: `test-results/frame-${size.width}x${size.height}.png`,
    });
    await context.close();
  });
