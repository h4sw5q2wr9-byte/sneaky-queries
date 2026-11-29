import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { translate } from "../../src/lib/i18n";
import type { StringKey } from "../../src/lib/i18n";
import type { Locale } from "../../src/lib/types";
export const text = (locale: Locale, key: StringKey) => translate(locale, key);
export async function fillLocalNames(
  page: Page,
  names: string[],
  locale: Locale = "en",
) {
  await pickCount(page, text(locale, "localPlayerCount"), names.length);
  for (let i = 0; i < names.length; i++) {
    await page
      .getByRole("textbox", {
        name: text(locale, "localPlayerName").replace("{n}", String(i + 1)),
        exact: true,
      })
      .fill(names[i]);
    if ((i + 1) % 4 === 0 && i + 1 < names.length)
      await page
        .getByRole("button", { name: text(locale, "nextPlayers"), exact: true })
        .click();
  }
}
export async function pickCount(page: Page, group: string, value: number) {
  await page
    .getByRole("radiogroup", { name: group, exact: true })
    .getByRole("radio", { name: String(value), exact: true })
    .click();
}
export async function pickLanguage(page: Page, locale: Locale) {
  await page
    .getByRole("radio", {
      name: locale === "nl" ? "Nederlands" : "English",
      exact: true,
    })
    .click();
}
export async function localOptions(page: Page, locale: Locale = "en") {
  await page
    .getByRole("button", { name: text(locale, "nextStep"), exact: true })
    .click();
  await expect(
    page.getByRole("group", { name: text(locale, "impostors"), exact: true }),
  ).toBeVisible();
}
export async function findName(
  page: Page,
  name: string,
  locale: Locale = "en",
) {
  const target = page.getByRole("button", {
    name: `${name}, ${text(locale, "localChooseName")}`,
    exact: true,
  });
  for (let i = 0; i < 8; i++) {
    if (await target.count()) return target;
    const next = page.getByRole("button", {
      name: text(locale, "nextPage"),
      exact: true,
    });
    if (await next.isEnabled()) await next.click();
    else {
      const previous = page.getByRole("button", {
        name: text(locale, "previousPage"),
        exact: true,
      });
      while (await previous.isEnabled()) await previous.click();
    }
  }
  throw new Error("Player card was not reachable through the pager.");
}
export async function choosePrivate(
  page: Page,
  name: string,
  locale: Locale = "en",
) {
  await (await findName(page, name, locale)).click();
  await expect(page.locator(".question")).toHaveCount(0);
  await page
    .getByRole("button", {
      name: text(locale, "localRevealQuestion"),
      exact: true,
    })
    .click();
  await expect(page.locator(".question")).toBeVisible();
  return (await page.locator(".question").textContent())!;
}
/** Answer the open private question, whatever its answer type. */
export async function answerPrivate(
  page: Page,
  answer: string,
  locale: Locale = "en",
) {
  const picker = page.getByRole("radiogroup", {
    name: text(locale, "playerLabel"),
  });
  const number = page.getByRole("textbox", {
    name: text(locale, "numberLabel"),
    exact: true,
  });
  if (await picker.count()) {
    await picker.getByRole("radio").first().click();
    return "player";
  }
  if (await number.count()) {
    await number.fill(String(answer.length));
    return "number";
  }
  await page
    .getByRole("textbox", { name: text(locale, "answerLabel"), exact: true })
    .fill(answer);
  return "word";
}
export async function submitPrivate(
  page: Page,
  answer: string,
  locale: Locale = "en",
) {
  await answerPrivate(page, answer, locale);
  await page
    .getByRole("button", { name: text(locale, "lockAnswer"), exact: true })
    .click();
  await expect(page.locator(".question")).toHaveCount(0);
  await expect(page.locator(".answer-note")).toHaveCount(0);
  await page
    .getByRole("button", {
      name: text(locale, "localBackToCards"),
      exact: true,
    })
    .click();
}
/** From the name cards: reveal every answer, count down and record a vote. */
export async function revealAndAccuse(
  page: Page,
  accused: string | "tie",
  locale: Locale = "en",
) {
  await page
    .getByRole("button", { name: text(locale, "localContinue"), exact: true })
    .click();
  await page
    .getByRole("button", { name: new RegExp(text(locale, "nextAnswer")) })
    .click();
  await page
    .getByRole("button", { name: text(locale, "showAll"), exact: true })
    .click();
  await page
    .getByRole("button", { name: text(locale, "toVote"), exact: true })
    .click();
  await page
    .getByRole("button", { name: text(locale, "startCountdown"), exact: true })
    .click();
  const group = page.getByRole("group", { name: text(locale, "whoAccused") });
  await expect(group).toBeVisible({ timeout: 8000 });
  if (accused === "tie")
    await page
      .getByRole("button", { name: text(locale, "tieButton"), exact: true })
      .click();
  else await group.getByRole("button", { name: accused, exact: true }).click();
}
export async function revealOnline(page: Page, locale: Locale = "en") {
  await expect(
    page.getByRole("heading", { name: text(locale, "onlineCoverTitle") }),
  ).toBeVisible();
  await expect(page.locator(".question")).toHaveCount(0);
  await page
    .getByRole("button", {
      name: text(locale, "localRevealQuestion"),
      exact: true,
    })
    .click();
  await expect(page.locator(".question")).toBeVisible();
  return (await page.locator(".question").textContent())!;
}
export async function createOnline(page: Page, nickname: string, capacity = 3) {
  await page.getByRole("button", { name: "Online party", exact: true }).click();
  await page.getByRole("button", { name: /^Create a party/ }).click();
  await page
    .getByRole("textbox", { name: "Your nickname", exact: true })
    .fill(nickname);
  await pickCount(page, "Room size", capacity);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page
    .getByRole("button", { name: "Let’s get sneaky", exact: true })
    .click();
  await expect(page.locator(".room-code")).toBeVisible();
  return (await page.locator(".room-code").textContent())!;
}
export async function expectScreenFit(page: Page, allowInternalScroll = false) {
  // Measure the settled screen, including 3D card flips. Ignore infinite decoration.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations !== Infinity,
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const result = await page.evaluate(() => {
    const height = window.visualViewport?.height || innerHeight;
    const top = window.visualViewport?.offsetTop || 0;
    const visible = (el: Element) => el.getClientRects().length > 0;
    const controls = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".action-dock button, .top-bar button",
      ),
    ).filter(visible);
    return {
      horizontal: document.documentElement.scrollWidth > innerWidth + 1,
      documentScroll:
        document.documentElement.scrollHeight > innerHeight + 1 ||
        document.body.scrollHeight > innerHeight + 1 ||
        scrollY !== 0,
      clippedActions: controls
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > top + height + 1 || r.top < top - 1;
        })
        .map((el) => el.getAttribute("aria-label") || el.textContent),
      internal: Array.from(
        document.querySelectorAll<HTMLElement>(
          ".scroll-region, .name-card-grid, .screen-body",
        ),
      )
        .filter(visible)
        .filter((el) => el.scrollHeight > el.clientHeight + 3)
        .map((el) =>
          [el.className, el.closest("[data-view]")?.getAttribute("data-view")]
            .filter(Boolean)
            .join(" @ "),
        ),
    };
  });
  if (result.clippedActions.length) {
    await page.screenshot({ path: "test-results/clipped-actions.png" });
    console.log(
      await page
        .locator(".screen, .answer-layout, .action-dock")
        .evaluateAll((elements) =>
          elements.map((el) => ({
            class: el.className,
            rect: el.getBoundingClientRect().toJSON(),
          })),
        ),
    );
  }
  expect(result.horizontal).toBe(false);
  expect(result.documentScroll).toBe(false);
  expect(result.clippedActions).toEqual([]);
  if (!allowInternalScroll) expect(result.internal).toEqual([]);
  expect(await page.evaluate(findOverlaps)).toEqual([]);
}

/** Visible text and controls whose boxes overlap (ignores decorative
 * aria-hidden art, content behind an open modal, and clipped overflow). */
function findOverlaps() {
  const sel =
    "button, a, input, textarea, select, h1, h2, h3, p, label, .kicker, .seat-name, .seat-status, .answer-name, .name-card-title, .name-card-status, .setup-summary > span, .live-chip, .toast";
  const modal = document.querySelector('[aria-modal="true"]');
  const els = [...(modal || document).querySelectorAll(sel)].filter(
    (el: Element) => {
      if (el.closest('[aria-hidden="true"], .sr-only')) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || +cs.opacity === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    },
  );
  // Visible part of an element: its box clipped by scrolling/clipping ancestors.
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    let box = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    for (let p = el.parentElement; p; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (
        /(auto|scroll|hidden|clip)/.test(
          cs.overflow + cs.overflowX + cs.overflowY,
        )
      ) {
        const q = p.getBoundingClientRect();
        box = {
          l: Math.max(box.l, q.left),
          t: Math.max(box.t, q.top),
          r: Math.min(box.r, q.right),
          b: Math.min(box.b, q.bottom),
        };
      }
    }
    return box;
  };
  const out: string[] = [];
  for (let i = 0; i < els.length; i++)
    for (let j = i + 1; j < els.length; j++) {
      const a = els[i],
        b = els[j];
      if (a.contains(b) || b.contains(a)) continue;
      const r = visible(a),
        s = visible(b);
      const w = Math.min(r.r, s.r) - Math.max(r.l, s.l);
      const h = Math.min(r.b, s.b) - Math.max(r.t, s.t);
      if (w > 2 && h > 2)
        out.push(
          `${a.tagName}.${a.className} "${(a.textContent || "").trim().slice(0, 24)}" × ${b.tagName}.${b.className} "${(b.textContent || "").trim().slice(0, 24)}"`,
        );
    }
  return out;
}
