import type { Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { generated } from "./generated";
import { expectFitForPhone, phone } from "./phone-page";
import { plainSentences } from "./plain-sentences";
import { chooseInNavbar } from "./settings-page";
import { lookFor, results } from "./studio-search";

/** A page in another language, such as `export.fr.md`, has no address. */
const translation = /\.[a-z]{2}\.md$/;
const ofFolder = /(?:^|\/)index$/;

const addressOf = (name: string) => (name === "" ? "/guide" : `/guide/${name}`);

/** Addresses of all pages in the folder `guide` of an app. */
const pagesIn = (folder: URL) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".md") && !translation.test(file))
    .map((file) => file.slice(0, -".md".length).replace(ofFolder, ""))
    .map(addressOf);

/** Plain sentences of the guide, each with the address of its page. */
const sentencesIn = (folder: URL) =>
  readdirSync(folder, { encoding: "utf8" })
    .filter((file) => file.endsWith(".md") && !translation.test(file))
    .flatMap((file) => {
      const name = file.slice(0, -".md".length).replace(ofFolder, "");
      const text = readFileSync(new URL(file, folder), "utf8");
      return plainSentences(text).map((query) => ({
        ...{ query, path: addressOf(name).slice("/guide/".length) },
        address: addressOf(name),
      }));
    });

const [guide, start] = [/\/guide$/, /\/guide\/get-started$/];
const changesPage = /\/whats-new$/;
const [toGuide, toChanges] = [/^Guide/, /^News/];
const startTitle = /^Get started/;
const somethingSaid = /\S/;
const [nextPage, previousPage] = [/^Next/, /^Previous/];
const pagesKey = /^Pages of the guide/;
const appsKey = /: change app$/;

const whatsNew = [
  { language: "English", title: "News", roadmap: "Coming next" },
  { language: "Français", title: "Nouveautés", roadmap: "Bientôt" },
  { language: "日本語", title: "新着情報", roadmap: "これから" },
] as const;

/** What the search reads, as Vite serves it. */
const guideTexts = /guide-said/;

const article = (page: Page) => page.getByRole("article");

/** The way to the guide in the header of a wide window. */
const tab = (page: Page) =>
  page.getByRole("banner").getByRole("link", { name: "Guide", exact: true });

async function openFromTab(page: Page, from: string) {
  await page.goto(from);
  // A new dev server may load the page again while it compiles the next one.
  await expect(async () => {
    await tab(page).click();
    await expect(page).toHaveURL(guide, { timeout: 2000 });
  }).toPass();
  await expect(tab(page)).toHaveAttribute("aria-current", "page");
  await expect(article(page).getByRole("heading", { level: 1 })).toBeVisible();
}

/** What the guide of every app has to do, for someone who isn't signed in. */
export function testGuide(from: string, folder: URL) {
  const addresses = pagesIn(folder);

  test("the guide is in the header, and starts with the first steps", async ({
    page,
  }) => {
    await openFromTab(page, from);
    if (!addresses.includes("/guide/get-started")) return;
    await expect(async () => {
      await article(page)
        .getByRole("link", { name: "Get started", exact: true })
        .first()
        .click();
      await expect(page).toHaveURL(start, { timeout: 2000 });
    }).toPass();
    await expect(
      article(page).getByRole("heading", { level: 1, name: startTitle }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(guide);
  });

  test("any page of the guide opens by its address, with its pictures", async ({
    page,
  }) => {
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...addresses), async (address) => {
        await page.goto(address);
        await expect(
          article(page).getByRole("heading", { level: 1 }),
        ).toBeVisible();
        for (const picture of await article(page).getByRole("img").all()) {
          await picture.scrollIntoViewIfNeeded();
          await expect(picture).not.toHaveJSProperty("naturalWidth", 0);
          await expect(picture).toHaveAttribute("alt", somethingSaid);
        }
      }),
      { numRuns: 4 },
    );
  });

  const sentences = sentencesIn(folder);
  // A short guide may have none that are plain.
  if (sentences.length > 0) {
    test("the search finds what the guide says, and leads to it", async ({
      page,
    }) => {
      const { address, path, query } = await generated(
        "sentence",
        fc.constantFrom(...sentences),
      );
      await page.goto(from);
      await lookFor(page, query);
      const own = `[data-value="guide:${path}"], [data-value^="guide:${path}#"]`;
      await results(page)
        .filter({ has: page.locator("mark") })
        .and(page.locator(own))
        .first()
        .click();
      await expect(page).toHaveURL((url) => url.pathname === address);
      await expect(article(page)).toContainText(query);
    });
  }

  test("the search says so when the texts of the guide don't come", async ({
    page,
  }) => {
    await page.route(guideTexts, (route) => route.abort());
    await page.goto(from);
    await lookFor(page, "guide");
    await expect(page.getByText("Only titles are searched.")).toBeVisible();
    await expect(results(page)).not.toHaveCount(0);
  });

  for (const { language, title, roadmap } of whatsNew) {
    test(`what changed and what is coming have a page: ${language}`, async ({
      page,
    }) => {
      await page.goto("/guide");
      await chooseInNavbar(page, language);
      const heading = page.getByRole("heading", { level: 1, name: title });
      await expect(async () => {
        await page
          .getByRole("banner")
          .getByRole("link", { name: title, exact: true })
          .click({ timeout: 2000 });
        await expect(heading).toBeVisible({ timeout: 2000 });
      }).toPass();
      await expect(page).toHaveURL(changesPage);
      // It is a page beside the guide, and not one of it.
      await expect(
        page.locator('header a[aria-current="page"]:visible'),
      ).toHaveText(title);

      const coming = page.getByRole("region", { name: roadmap, exact: true });
      await expect(coming.getByRole("listitem")).not.toHaveCount(0);

      // Every day says something, and the newest comes first.
      const days = page
        .getByRole("main")
        .getByRole("region")
        .filter({ has: page.getByRole("time") });
      const dates = await days
        .getByRole("time")
        .evaluateAll((times) =>
          times.map((time) => time.getAttribute("datetime")),
        );
      expect(dates.length).toBeGreaterThan(0);
      expect(dates).toEqual([...new Set(dates)].sort().reverse());
      for (const day of await days.all()) {
        await expect(day.getByRole("listitem")).not.toHaveCount(0);
      }
      for (const picture of await days.getByRole("img").all()) {
        await picture.scrollIntoViewIfNeeded();
        await expect(picture).not.toHaveJSProperty("naturalWidth", 0);
        await expect(picture).toHaveAttribute("alt", somethingSaid);
      }
    });
  }

  test("the guide is read from one page to the next, and back", async ({
    page,
  }) => {
    test.skip(addresses.length < 2, "It has a single page.");
    const next = page.getByRole("link", { name: nextPage });
    const previous = page.getByRole("link", { name: previousPage });
    await page.goto("/guide");
    await expect(previous).toHaveCount(0);
    const second = (await next.getAttribute("href")) ?? "";
    expect(addresses).toContain(second);
    const toSecond = next.and(page.locator(`[href="${second}"]`));
    // A press can arrive and still be reported as too late. The next one must
    // not lead a page further, so it is only for the link of the first page.
    await expect(async () => {
      if (guide.test(page.url())) await toSecond.click({ timeout: 2000 });
      await expect(page).toHaveURL(new RegExp(`${second}$`), { timeout: 2000 });
    }).toPass();
    await previous.click();
    await expect(page).toHaveURL(guide);
  });

  test.describe("on a phone", () => {
    test.use(phone());

    test("the pages are behind a key that stays in reach", async ({ page }) => {
      const address = await generated(
        "a page to open",
        fc.constantFrom(...addresses),
      );
      await page.goto("/guide");
      const key = page.getByRole("button", { name: pagesKey });
      const list = page.getByRole("navigation", { name: "Pages of the guide" });
      await page.evaluate(() => window.scrollTo(0, 600));
      await expect(key).toBeInViewport({ ratio: 1 });
      await expect(async () => {
        await key.click({ timeout: 2000 });
        await expect(list).toBeVisible({ timeout: 2000 });
      }).toPass();
      await list.locator(`a[href="${address}"]`).click();
      await expect(list).toBeHidden();
      await expect(page).toHaveURL(new RegExp(`${address}$`));
      await expect(key).toBeVisible();
    });

    test("the parts of a page are behind a key, and lead to them", async ({
      page,
    }) => {
      const address = await generated("a page", fc.constantFrom(...addresses));
      // The browser opens the list by itself, and the page closes it.
      await page.goto(address, { waitUntil: "networkidle" });
      const key = page.getByRole("button", { name: "On this page" });
      test.skip((await key.count()) === 0, "The page has no parts.");
      const parts = page.getByRole("navigation", { name: "On this page" });
      await expect(async () => {
        await key.tap({ timeout: 2000 });
        await expect(parts).toBeVisible({ timeout: 2000 });
      }).toPass();
      const part = parts.getByRole("link").last();
      const name = ((await part.textContent()) ?? "").trim();
      await part.tap();
      await expect(parts).toBeHidden();
      await expect(
        article(page).getByRole("heading", { name, exact: true }),
      ).toBeInViewport();
    });

    test("the name of the app opens the way to the guide and the news", async ({
      page,
    }) => {
      await page.goto(from);
      for (const [name, address] of [
        [toGuide, guide],
        [toChanges, changesPage],
      ] as const) {
        await expect(async () => {
          await page.getByRole("button", { name: appsKey }).tap();
          const way = page.getByRole("banner").getByRole("link", { name });
          // It is apart from the way to the other apps.
          const others = page.getByRole("group", { name: "Apps", exact: true });
          await expect(others).toBeVisible({ timeout: 2000 });
          await expect(others.getByRole("link", { name })).toHaveCount(0);
          await way.tap({ timeout: 2000 });
          await expect(page).toHaveURL(address, { timeout: 2000 });
          await expect(way).toBeHidden();
        }).toPass();
      }
    });

    test("what is coming is one tap from the title of the news", async ({
      page,
    }) => {
      await page.goto("/whats-new");
      const coming = page.getByRole("region", { name: "Coming next" });
      await page
        .getByRole("main")
        .getByRole("link", { name: "Coming next" })
        .tap();
      await expect(
        coming.getByRole("heading", { name: "Coming next" }),
      ).toBeInViewport({ ratio: 1 });
      await expectFitForPhone(page);
    });

    test("any page of the guide fits any phone", async ({ page }) => {
      const width = await generated(
        "the width of a phone",
        fc.integer({ min: 320, max: 430 }),
      );
      await page.setViewportSize({ width, height: 760 });
      await page.goto(await generated("a page", fc.constantFrom(...addresses)));
      await expectFitForPhone(page);
    });
  });
}
