import type { Page } from "@playwright/test";
import type { ShownCard } from "../testings/cards";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { everyCard, shownCards } from "../testings/cards";

const field = (page: Page) =>
  page.getByRole("main").getByRole("search").getByRole("textbox");

async function search(page: Page, words: string) {
  if (!(await field(page).isVisible())) await page.goto("/explore");
  await page.waitForLoadState("networkidle");
  await field(page).fill(words);
  await field(page).press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Results for" }),
  ).toBeVisible();
}

const inOrder = (cards: ShownCard[]) =>
  [...cards].sort((a, b) => a.href.localeCompare(b.href, "en"));

/** Some of the letters of a name, in capitals or not. */
const partOf = (name: string) =>
  fc
    .tuple(
      fc.nat(name.length - 1),
      fc.integer({ min: 3, max: 8 }),
      fc.boolean(),
    )
    .map(([from, length, isLoud]) => {
      const part = name.slice(from, from + length);
      return isLoud ? part.toUpperCase() : part.toLowerCase();
    })
    .filter((part) => part.trim() !== "");

test("a search finds all that has the words in its title or its maker's name", async ({
  page,
}) => {
  const all = await everyCard(page);
  const words = await generated(
    "The words",
    fc
      .constantFrom(...all.flatMap(({ title, maker }) => [title, maker]))
      .chain(partOf),
  );
  const needle = words.trim().toLowerCase();
  const found = all.filter(({ title, maker }) =>
    [title, maker].some((name) => name.toLowerCase().includes(needle)),
  );

  await search(page, words);
  const main = page.getByRole("main");
  const count = main.getByText(/^\d+ match(es)? across/);
  await expect(count).toBeVisible();
  const shown = await shownCards(main);
  await expect(count).toHaveText(new RegExp(`^${String(shown.length)} `));
  const isFound = ({ href }: ShownCard) =>
    found.some((card) => card.href === href);
  expect(inOrder(shown.filter(isFound))).toEqual(inOrder(found));
  // Characters are also found by how the words of any of their names begin.
  const starts = needle.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
  for (const { href, title, maker } of shown.filter((one) => !isFound(one))) {
    expect(href).toMatch(/^\/characters\//);
    const names = `${title} ${maker}`
      .toLowerCase()
      .split(/[^\p{L}\p{N}\p{M}]+/u);
    expect(
      starts.every((start) => names.some((name) => name.startsWith(start))),
    ).toBe(true);
  }
});

test("what a search found opens, and leaves the search as it was", async ({
  page,
}) => {
  await page.goto("/following?tab=characters");
  const cards = await shownCards(page.getByRole("tabpanel"));
  const { title } = await generated("The item", fc.constantFrom(...cards));
  await search(page, title);
  const address = page.url();

  await page
    .getByRole("main")
    .getByRole("link", { name: title, exact: true })
    .last()
    .click();
  const window = page.getByRole("dialog", { name: title });
  await expect(window).toBeVisible();
  await page.reload();
  await expect(window).toBeVisible();
  await window.getByRole("button", { name: "Close" }).click();
  await expect(window).toHaveCount(0);
  await expect(page).toHaveURL(address);
  await expect(field(page)).toHaveValue(title);
});

test("a search for anything can be sent to someone", async ({ page }) => {
  const words = await generated(
    "The words",
    fc
      .oneof(
        fc.string({ unit: "grapheme", minLength: 1, maxLength: 20 }),
        fc.double().map(String),
        fc.json({ maxDepth: 1 }),
      )
      // A field of one line leaves these out.
      .map((text) => text.replaceAll(/[\r\n]/g, "").trim())
      .filter((text) => text !== ""),
  );
  await page.goto("/");
  await search(page, words);
  const other = await page.context().newPage();
  await other.goto(page.url());
  await expect(field(other)).toHaveValue(words);
  await expect(other.getByRole("heading", { level: 1 })).toHaveText(
    `Results for “${words}”`,
  );
});

test("an address written by hand always opens Explore", async ({ page }) => {
  const value = await generated("The value", fc.json({ maxDepth: 1 }));
  const response = await page.goto(`/explore?q=${encodeURIComponent(value)}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /^Results for|^Find your favourite merch/,
  );
});

test("a search that finds nothing says so, and leads back to everything", async ({
  page,
}) => {
  // No name in Reiya has these letters.
  const words = await generated(
    "The words",
    fc.stringMatching(/^[\u16A0-\u16EA]{3,12}$/),
  );
  await page.goto("/");
  await search(page, words);
  await expect(page.getByText("Nothing matched.")).toBeVisible();
  await expect(page.getByText("No results found")).toBeVisible();
  await page.getByRole("link", { name: "Clear search" }).click();
  await expect(page).toHaveURL("/explore");
  await expect(field(page)).toHaveValue("");
  await expect(
    page.getByRole("tab", { name: "Merch", exact: true }),
  ).toBeVisible();
});
