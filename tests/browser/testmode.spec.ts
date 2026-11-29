import { test, expect } from "@playwright/test";
import { answerPrivate, expectScreenFit } from "./helpers";

test("solo test mode plays a full online-style round with bots, without Firebase", async ({
  page,
}) => {
  const backend: string[] = [];
  page.on("request", (r) => {
    if (
      /identitytoolkit|securetoken|firebasedatabase|firebaseio\.com/.test(
        r.url(),
      )
    )
      backend.push(r.url());
  });
  await page.goto("./?test=1&lang=en");
  await expect(page.getByText("TEST MODE", { exact: true })).toBeVisible();
  await page
    .getByRole("radiogroup", { name: "Bots" })
    .getByRole("radio", { name: "2", exact: true })
    .click();
  await page
    .getByRole("radiogroup", { name: "Speed" })
    .getByRole("radio", { name: "Fast" })
    .click();
  await page
    .getByRole("radiogroup", { name: "Me", exact: true })
    .getByRole("radio", { name: "Impostor" })
    .click();
  // Bots walk in and get ready on their own.
  await expect(page.locator(".seat.is-ready")).toHaveCount(2, {
    timeout: 8000,
  });
  await expectScreenFit(page, true);
  await page.getByRole("button", { name: "I’m ready", exact: true }).click();
  await page
    .getByRole("button", { name: "Start the round", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reveal my question", exact: true })
    .click();
  await expect(page.locator(".question")).toBeVisible();
  await answerPrivate(page, "Pizza");
  await page
    .getByRole("button", { name: "Lock in my answer", exact: true })
    .click();
  // Bots answer after short random delays, then the reveal starts.
  await expect(page.locator(".original-panel .question")).toBeVisible({
    timeout: 8000,
  });
  await page.getByRole("button", { name: /Next answer/ }).click();
  await page.getByRole("button", { name: "Show all", exact: true }).click();
  await expect(page.locator(".answer-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Time to vote", exact: true }).click();
  await page
    .getByRole("radiogroup", { name: "Who's the impostor?" })
    .getByRole("radio")
    .first()
    .click();
  await page.getByRole("button", { name: "Lock my vote", exact: true }).click();
  // Bots vote; the verdict shows me unmasked, plus the vote tally.
  await expect(page.locator(".impostor-person h2")).toHaveText("You", {
    timeout: 8000,
  });
  await expect(page.locator(".vote-chip")).not.toHaveCount(0);
  await page.screenshot({ path: "test-results/testmode-verdict.png" });
  await page.getByRole("button", { name: "Play again", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Reveal my question", exact: true }),
  ).toBeVisible();
  expect(backend).toEqual([]);
});

test("the language switch is hidden: the game is Dutch only", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("radiogroup", { name: /Taal|Language/ }),
  ).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", "nl");
  await expect(
    page.getByRole("button", { name: "Geef door & speel" }),
  ).toBeVisible();
});
