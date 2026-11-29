import { test, expect } from "@playwright/test";
import { questionSets, topicGroups } from "../../src/data/sets";
import {
  answerPrivate,
  choosePrivate,
  expectScreenFit,
  fillLocalNames,
  localOptions,
  pickCount,
  pickLanguage,
  submitPrivate,
  text,
} from "./helpers";

const LONG = "A long answer that fills the whole note";

test("Pass & Play completes private turns, safe refresh, discussion, reveal and replay without Firebase", async ({
  page,
  context,
}) => {
  const backendRequests: string[] = [];
  page.on("request", (request) => {
    if (
      /identitytoolkit|securetoken|firebasedatabase|firebaseio\.com/.test(
        request.url(),
      )
    )
      backendRequests.push(new URL(request.url()).pathname);
  });
  await page.goto("./?lang=en");
  const launcher = await page.evaluate(async () => {
    const manifestUrl = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    )!.href;
    const manifest = await (await fetch(manifestUrl)).json();
    const icons = await Promise.all(
      manifest.icons.map(async (icon: { src: string }) => {
        const response = await fetch(new URL(icon.src, manifestUrl));
        const bytes = await response.arrayBuffer();
        const view = new DataView(bytes);
        return {
          ok: response.ok,
          width: view.getUint32(16),
          height: view.getUint32(20),
        };
      }),
    );
    const touch = await fetch(
      document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')!
        .href,
    );
    return {
      display: manifest.display,
      start: new URL(manifest.start_url, manifestUrl).pathname,
      base: new URL("./", location.href).pathname,
      icons,
      touch: touch.ok,
    };
  });
  expect(launcher.display).toBe("standalone");
  expect(launcher.start).toBe(launcher.base);
  expect(launcher.icons).toEqual([
    { ok: true, width: 192, height: 192 },
    { ok: true, width: 512, height: 512 },
    { ok: true, width: 512, height: 512 },
  ]);
  expect(launcher.touch).toBe(true);

  // Calm home screen: no endless decorative animation.
  await expect(page.locator(".hero-mascot .mascot-pupils")).toHaveCSS(
    "animation-name",
    "none",
  );
  await page.getByRole("button", { name: "Pass & Play", exact: true }).click();
  await fillLocalNames(page, ["Alice", "Bob", "Cara"]);
  await localOptions(page);
  // The one global language choice, and no second setup language selector.
  await expect(page.getByRole("radiogroup", { name: "Language" })).toHaveCount(
    1,
  );
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Deal the questions", exact: true })
    .click();
  await expect(page.locator(".name-card")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Reveal the answers", exact: true }),
  ).toBeDisabled();
  await page.screenshot({
    path: "test-results/passplay-cards-mobile.png",
    animations: "disabled",
  });
  const first = await choosePrivate(page, "Alice");
  // Big moment #1: the question card turns over.
  await expect(page.locator(".question-card")).toHaveCSS(
    "animation-name",
    "bigReveal",
  );
  await answerPrivate(page, "Unsubmitted private draft");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Who’s next?", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".question")).toHaveCount(0);
  expect(await choosePrivate(page, "Alice")).toBe(first);
  // The unsubmitted draft is gone (word or number field).
  await expect(page.locator(".answer-note :is(textarea, input)")).toHaveValue(
    "",
  );
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
  });
  await expect(
    page.getByRole("heading", { name: "Who’s next?", exact: true }),
  ).toBeVisible();
  const seen: Record<string, string> = {
    Alice: await choosePrivate(page, "Alice"),
  };
  await submitPrivate(page, "My garden gnome");
  await expect(
    page.getByRole("button", { name: "Alice, Answer locked", exact: true }),
  ).toBeDisabled();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Alice, Answer locked", exact: true }),
  ).toBeDisabled();
  await context.setOffline(true);
  seen.Cara = await choosePrivate(page, "Cara");
  await submitPrivate(page, "A tiny dragon");
  seen.Bob = await choosePrivate(page, "Bob");
  await submitPrivate(page, "My homework");
  await expect(page.locator(".name-card.answered")).toHaveCount(3);
  await page
    .getByRole("button", { name: "Reveal the answers", exact: true })
    .click();
  const original = (await page
    .locator(".original-panel .question")
    .textContent())!;
  expect(Object.values(seen).filter((q) => q === original)).toHaveLength(2);
  const impostor = Object.keys(seen).find((name) => seen[name] !== original)!;
  // Answers flip in one at a time.
  await expect(page.locator(".answer-card")).toHaveCount(0);
  await page.getByRole("button", { name: /Next answer/ }).click();
  await expect(page.locator(".answer-card")).toHaveCount(1);
  await page.getByRole("button", { name: /Next answer/ }).click();
  await page.getByRole("button", { name: /Next answer/ }).click();
  await expect(page.locator(".answer-card")).toHaveCount(3);
  // The reveal progress survives a refresh (back online: no offline cache yet).
  await context.setOffline(false);
  await page.reload();
  await expect(page.locator(".answer-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Time to vote", exact: true }).click();
  await page
    .getByRole("button", { name: "Start the countdown", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Who got the most fingers?" })
    .getByRole("button", { name: impostor, exact: true })
    .click({ timeout: 8000 });
  await expect(page.getByRole("heading", { name: "Caught!" })).toBeVisible();
  await expect(page.locator(".impostor-person h2")).toHaveText(impostor);
  await expect(page.locator(".revealed-question")).toHaveText(seen[impostor]);
  await expect(page.locator(".normal-card p")).toHaveText(original);
  await page.screenshot({
    path: "test-results/passplay-reveal-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Play again", exact: true }).click();
  await expect(page.locator(".name-card.answered")).toHaveCount(0);
  await page.getByRole("button", { name: "Change setup", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".name-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Change setup", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Player 1", exact: true }),
  ).toHaveValue("Alice");
  expect(backendRequests).toEqual([]);
  await context.setOffline(false);
});

test("Pass & Play has one language choice, seven players, paged reveals and Dutch questions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("./?mode=local&lang=en");
  await pickLanguage(page, "nl");
  const names = [
    "AlexandervanderBerg",
    "Bo",
    "Chris",
    "Dana",
    "Eli",
    "Fleur",
    "Gio",
  ];
  await fillLocalNames(page, names, "nl");
  await localOptions(page, "nl");
  await expect(page.getByRole("radiogroup", { name: "Taal" })).toHaveCount(1);
  await page
    .getByRole("group", { name: "Impostors", exact: true })
    .getByRole("button", { name: "3", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Deel de vragen uit", exact: true })
    .click();
  await expect(
    page.getByRole("radio", { name: "English", exact: true }),
  ).toBeDisabled();
  const seen: Record<string, string> = {};
  for (const name of names) {
    seen[name] = await choosePrivate(page, name, "nl");
    await submitPrivate(page, `Antwoord van ${name}`, "nl");
  }
  await page
    .getByRole("button", { name: "Onthul de antwoorden", exact: true })
    .click();
  const original = (await page
    .locator(".original-panel .question")
    .textContent())!;
  expect(questionSets.some((q) => q.nl.normal === original && q.en)).toBe(true);
  // All three impostors share one impostor question.
  const others = Object.values(seen).filter((q) => q !== original);
  expect(Object.values(seen).filter((q) => q === original)).toHaveLength(4);
  expect(others).toHaveLength(3);
  expect(new Set(others).size).toBe(1);
  await page.getByRole("button", { name: /Volgend antwoord/ }).click();
  await page.getByRole("button", { name: "Toon alles", exact: true }).click();
  await expect(page.locator(".answer-card")).toHaveCount(7);
  await page
    .getByRole("button", { name: "Tijd om te stemmen", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start het aftellen", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Gelijkspel", exact: true })
    .click({ timeout: 8000 });
  await expect(page.getByText("Te close om te beslissen!")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "De impostors zijn ontsnapt!" }),
  ).toBeVisible({ timeout: 4000 });
  await expect(page.locator(".impostor-person")).toHaveCount(3);
  await expect(page.locator(".revealed-question")).toHaveText(others[0]);
  await page
    .getByRole("button", { name: "Instellingen wijzigen", exact: true })
    .click();
  await expect(
    page.getByRole("radio", { name: "English", exact: true }),
  ).toBeEnabled();
  await pickCount(page, "Aantal spelers", 3);
  await page.getByRole("button", { name: "Verder", exact: true }).click();
  await expect(
    page
      .getByRole("group", { name: "Impostors", exact: true })
      .getByRole("button", { name: "1", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("setup back goes one step back; leaving a game asks first and Home offers continue or new", async ({
  page,
}) => {
  await page.goto("./?mode=local&lang=en");
  await fillLocalNames(page, ["Ann", "Ben", "Cy"]);
  await localOptions(page);
  // The top-left button is a real back button during setup.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Player 1" })).toHaveValue(
    "Ann",
  );
  await localOptions(page);
  await page
    .getByRole("button", { name: "Deal the questions", exact: true })
    .click();
  await choosePrivate(page, "Ann");
  // During a game it becomes "Leave game", which asks for confirmation.
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  await page.getByRole("button", { name: "Leave game", exact: true }).click();
  await page.getByRole("button", { name: "Keep playing", exact: true }).click();
  await expect(page.locator(".question")).toBeVisible();
  await page.getByRole("button", { name: "Leave game", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Leave game", exact: true })
    .click();
  // Home makes the choice obvious, and the private question is closed.
  await expect(
    page.getByRole("button", { name: "Continue game", exact: true }),
  ).toBeVisible();
  await expectScreenFit(page);
  await page
    .getByRole("button", { name: "Continue game", exact: true })
    .click();
  await expect(page.locator(".name-card")).toHaveCount(3);
  await expect(page.locator(".question")).toHaveCount(0);
  await page.getByRole("button", { name: "Leave game", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Leave game", exact: true })
    .click();
  await page.getByRole("button", { name: "New game", exact: true }).click();
  // A new game keeps the players and starts at setup.
  await expect(page.getByRole("textbox", { name: "Player 1" })).toHaveValue(
    "Ann",
  );
  await page.getByRole("button", { name: "Back home", exact: true }).click();
  await expect(page.getByRole("button", { name: "Continue game" })).toHaveCount(
    0,
  );
});

test("choosing one phone from an invitation preserves the local route on refresh", async ({
  page,
}) => {
  await page.goto("./?room=ABC234&lang=en");
  await page.getByRole("button", { name: "Back home", exact: true }).click();
  await page.getByRole("button", { name: "Pass & Play", exact: true }).click();
  await expect(page).toHaveURL(/mode=local/);
  expect(new URL(page.url()).searchParams.has("room")).toBe(false);
  await page.evaluate(() => sessionStorage.setItem("sq-room", "OLD234"));
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Who’s playing?", exact: true }),
  ).toBeVisible();
});

for (const size of [
  { width: 320, height: 568, lang: "en" as const },
  { width: 375, height: 667, lang: "nl" as const },
  { width: 390, height: 844, lang: "en" as const },
])
  test(`Pass & Play fits ${size.width}×${size.height} without page scrolling, including ten players`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("./?lang=en");
    if (size.lang === "nl") await pickLanguage(page, "nl");
    const t = (key: Parameters<typeof text>[1]) => text(size.lang, key);
    await expectScreenFit(page);
    await expect(page.locator(".hero-mascot .mascot-pupils")).toHaveCSS(
      "animation-name",
      "none",
    );
    await page.screenshot({
      path: `test-results/home-${size.width}.png`,
      animations: "disabled",
    });
    await page
      .getByRole("button", { name: t("passPlay"), exact: true })
      .click();
    await expectScreenFit(page, size.height < 600);
    const names = Array.from({ length: 10 }, (_, i) => `Player ${i + 1}`);
    await fillLocalNames(page, names, size.lang);
    await expectScreenFit(page);
    await localOptions(page, size.lang);
    // The tiniest phones may scroll the rules inside their own region.
    await expectScreenFit(page, size.height < 600);
    // Keep only the food/party/music topic: its approved sets are all word
    // questions, which this keyboard test needs.
    for (const group of topicGroups.filter((g) => g.id !== "fun"))
      await page
        .getByRole("button", { name: group[size.lang], exact: true })
        .click();
    await page.screenshot({
      path: `test-results/setup-${size.width}.png`,
      animations: "disabled",
    });
    await page
      .getByRole("button", { name: t("localStart"), exact: true })
      .click();
    await expect(page.locator(".name-card")).toHaveCount(4);
    await expectScreenFit(page);
    await page
      .getByRole("button", { name: t("nextPage"), exact: true })
      .click();
    await expectScreenFit(page);
    await page
      .getByRole("button", { name: t("nextPage"), exact: true })
      .click();
    await expect(page.locator(".name-card")).toHaveCount(2);
    await expectScreenFit(page);
    await choosePrivate(page, names[9], size.lang);
    await expectScreenFit(page);
    await page
      .getByRole("textbox", { name: t("answerLabel"), exact: true })
      .fill(LONG);
    await expectScreenFit(page, true);
    await page.screenshot({
      path: `test-results/question-${size.width}.png`,
      animations: "disabled",
    });
    // Simulate an iPhone software keyboard (keyboard + suggestion bar):
    // ~260 px on 4.7" phones, ~380 px on 6.1" phones.
    const lock = page.getByRole("button", {
      name: t("lockAnswer"),
      exact: true,
    });
    const field = page.getByRole("textbox", {
      name: t("answerLabel"),
      exact: true,
    });
    const before = await lock.boundingBox();
    const visible = size.height - (size.height >= 800 ? 380 : 260);
    await page.evaluate((h) => {
      Object.defineProperty(window.visualViewport!, "height", {
        configurable: true,
        get: () => h,
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    }, visible);
    await expect(page.locator(".app-shell")).toHaveAttribute(
      "data-keyboard",
      "true",
    );
    await expectScreenFit(page, true);
    // On the smallest phones the answer area scrolls to the Lock button;
    // Return on the keyboard also locks the answer.
    if (size.height < 667) await lock.scrollIntoViewIfNeeded();
    await expect(lock).toBeInViewport();
    if (size.height >= 667) {
      // The glitch fix: nothing moves when the keyboard opens, and the
      // answer and Lock button are already above the keyboard, so iOS has
      // no reason to pan the page.
      const after = await lock.boundingBox();
      expect(after!.y).toBe(before!.y);
      expect(after!.y + after!.height).toBeLessThanOrEqual(visible);
      const box = await field.boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(visible);
    }
    // iOS pans the visual viewport as well as resizing it. The old height-only
    // mock missed the page lifting out of view when Safari focused the answer.
    for (const offset of [140, 42, 0]) {
      await page.evaluate((top) => {
        Object.defineProperty(window.visualViewport!, "offsetTop", {
          configurable: true,
          get: () => top,
        });
        window.visualViewport!.dispatchEvent(new Event("scroll"));
      }, offset);
      await expect
        .poll(() =>
          page
            .locator("#root")
            .evaluate((el) => Math.round(el.getBoundingClientRect().top)),
        )
        .toBe(offset);
      await expectScreenFit(page, true);
      const box = await field.boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(offset);
      expect(box!.y + box!.height).toBeLessThanOrEqual(offset + visible);
    }
    // Blurring a field happens before Safari finishes dismissing the keyboard.
    await page
      .getByRole("textbox", { name: t("answerLabel"), exact: true })
      .blur();
    await expect(page.locator(".app-shell")).toHaveAttribute(
      "data-keyboard",
      "true",
    );
    await expectScreenFit(page, true);
    // Dismissing the keyboard restores the full screen without a stale offset.
    await page.evaluate(() => {
      Object.defineProperty(window.visualViewport!, "height", {
        configurable: true,
        get: () => innerHeight,
      });
      window.visualViewport!.dispatchEvent(new Event("resize"));
    });
    await expect(page.locator(".app-shell")).toHaveAttribute(
      "data-keyboard",
      "false",
    );
    await expectScreenFit(page, true);
    await expect(
      page.getByRole("textbox", { name: t("answerLabel"), exact: true }),
    ).toHaveValue(LONG);
    // Return on the keyboard locks the answer.
    await field.press("Enter");
    await page
      .getByRole("button", { name: t("localBackToCards"), exact: true })
      .click();
    for (const name of names.slice(0, 9)) {
      await choosePrivate(page, name, size.lang);
      await submitPrivate(page, `Answer ${name}`, size.lang);
    }
    await page
      .getByRole("button", { name: t("localContinue"), exact: true })
      .click();
    await expectScreenFit(page);
    await page
      .getByRole("button", { name: new RegExp(t("nextAnswer")) })
      .click();
    await page.getByRole("button", { name: t("showAll"), exact: true }).click();
    await expectScreenFit(page, true);
    await page.screenshot({
      path: `test-results/answers-${size.width}.png`,
      animations: "disabled",
    });
    await page.getByRole("button", { name: t("toVote"), exact: true }).click();
    await expectScreenFit(page);
    await page
      .getByRole("button", { name: t("startCountdown"), exact: true })
      .click();
    await expect(
      page.getByRole("group", { name: t("whoAccused") }),
    ).toBeVisible({ timeout: 8000 });
    await expectScreenFit(page);
    await page
      .getByRole("button", { name: t("tieButton"), exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: t("escapedTitle") }),
    ).toBeVisible();
    await expectScreenFit(page, true);
    await page.screenshot({
      path: `test-results/verdict-${size.width}.png`,
      animations: "disabled",
    });
  });
