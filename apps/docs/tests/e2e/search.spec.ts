import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { settingsKey } from "@shikanime-studio/config/settings-page";
import {
  expectPointed,
  goTo,
  lookFor,
  results,
  searchField,
  spotlight,
} from "@shikanime-studio/config/studio-search";
import { assert, asyncProperty } from "fast-check";
import { sections } from "../../src/data/sections";
import { addressOf } from "../../src/lib/addresses";
import { anyPage, anySentence } from "./written";

test("the sections are offered before anything is typed", async ({ page }) => {
  await page.goto("/");
  await lookFor(page, "");
  await expect(results(page)).toHaveCount(sections.length);
});

test("any page is found by its title, and opened", async ({ page }) => {
  await page.goto("/");
  await assert(
    asyncProperty(anyPage(), async ({ path, title }) => {
      const isSection = sections.find((section) => section.path === path);
      const name = isSection?.label ?? title.replaceAll("`", "");
      await lookFor(page, name);
      const found = page.locator(
        `[role=option][data-value="${addressOf(path)}"]`,
      );
      await found.click();
      await expect(page).toHaveURL(addressOf(path));
      const heading = page.getByRole("heading", { level: 1 });
      await expectPointed(page, heading, "chosen");
    }),
    { numRuns: 8 },
  );
});

test("a part of another page is opened, and the line is around it", async ({
  page,
}) => {
  await page.goto("/");
  await goTo(page, "kinds of page docs", "Kinds of page");
  await expect(page).toHaveURL("/products/docs/#kinds-of-page");
  const heading = page.getByRole("heading", { name: "Kinds of page" });
  await expectPointed(page, heading, "chosen");
  await expect(spotlight(page)).toHaveCount(0);
  await expect(heading).toBeInViewport({ ratio: 1 });
});

test("the words of a page are found, with the sentence they are in", async ({
  page,
}) => {
  await page.goto("/");
  const { query, address } = await generated("sentence", anySentence());
  await lookFor(page, query);
  const found = results(page)
    .filter({ has: page.locator("mark") })
    .and(page.locator(`[data-value^="${address}"]`));
  await found.first().click();
  await expect(page).toHaveURL((url) => url.pathname === address);
  await expect(page.getByRole("main")).toContainText(query);
});

test("a part of the open page is shown before it is chosen", async ({
  page,
}) => {
  await page.goto("/products/docs/");
  await lookFor(page, "report or fix a mistake");
  const part = page.getByRole("heading", { name: "Report or fix a mistake" });
  await expectPointed(page, part, "marked");
  // The window is not over it.
  const search = await page.getByRole("dialog").boundingBox();
  const heading = await part.boundingBox();
  expect(heading!.y + heading!.height).toBeLessThanOrEqual(search!.y);
  // The page is where it was, once nothing was chosen.
  await page.keyboard.press("Escape");
  await expect(spotlight(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("the theme and the other apps are found too", async ({ page }) => {
  await page.goto("/");
  await lookFor(page, "dark");
  await expectPointed(page, settingsKey(page), "marked");
  await results(page).filter({ hasText: "Dark" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await lookFor(page, "photo");
  await expect(results(page).filter({ hasText: "Fade" }).first()).toBeVisible();
});

test("on a phone the search is behind the name of the site", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Docs: change app" }).click();
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await searchField(page).fill("fade architecture");
  await results(page).first().click();
  await expect(page).toHaveURL("/products/fade/architecture/");
});
