import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { chooseInNavbar } from "@shikanime-studio/config/settings-page";
import {
  formattingTag,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import * as fc from "fast-check";
import { KINDS } from "../../src/lib/kinds";
import { shownCards } from "../testings/cards";

const NAMES = {
  merchs: "Merch",
  events: "Events",
  artists: "Artists",
  characters: "Characters",
} as const;

test("each kind of thing has its own tab, which can be sent to someone", async ({
  page,
}) => {
  test.slow();
  await page.goto("/following");
  await page.waitForLoadState("networkidle");
  const seen = new Set<string>();
  for (const tab of KINDS) {
    const key = page.getByRole("tab", { name: NAMES[tab], exact: true });
    await key.click();
    await expect(page).toHaveURL(`/following?tab=${tab}`);
    const cards = await shownCards(page.getByRole("tabpanel"));
    for (const { href } of cards) {
      expect(seen, "is in one tab only").not.toContain(href);
      seen.add(href);
    }

    const other = await page.context().newPage();
    await other.goto(page.url());
    await expect(
      other.getByRole("tab", { name: NAMES[tab], exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    expect(await shownCards(other.getByRole("tabpanel"))).toEqual(cards);
    await other.close();
  }
});

test("each kind on Explore has all of it, and can be sent to someone", async ({
  page,
}) => {
  test.slow();
  for (const kind of KINDS) {
    await page.goto(`/following?tab=${kind}`);
    const all = await shownCards(page.getByRole("tabpanel"));
    await page.goto("/explore?type=events");
    await page.waitForLoadState("networkidle");
    const tab = page.getByRole("tab", { name: NAMES[kind], exact: true });
    await tab.click();
    // The usual one is not written.
    const address = kind === "merchs" ? "/explore" : `/explore?type=${kind}`;
    await expect(page).toHaveURL(address);
    expect(await shownCards(page.getByRole("tabpanel"))).toEqual(all);
    await page.reload();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    expect(await shownCards(page.getByRole("tabpanel"))).toEqual(all);
  }
});

test("a tab that does not exist opens the first one", async ({ page }) => {
  const tabs: readonly string[] = KINDS;
  const tab = await generated(
    "The tab",
    fc.string({ unit: "grapheme" }).filter((text) => !tabs.includes(text)),
  );
  await page.goto(`/following?tab=${encodeURIComponent(tab)}`);
  await expect(
    page.getByRole("tab", { name: NAMES.merchs, exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await shownCards(page.getByRole("tabpanel"));
});

test("a character says what it is from, and shows its picture", async ({
  page,
}) => {
  await page.goto("/following?tab=characters");
  const panel = page.getByRole("tabpanel");
  const cards = await shownCards(panel);
  const { title, maker, href } = await generated(
    "The character",
    fc.constantFrom(...cards),
  );
  await page.waitForLoadState("networkidle");
  await panel.locator(`h3 a[href="${href}"]`).click();
  const window = page.getByRole("dialog", { name: title });
  await expect(window.getByRole("heading", { name: title })).toBeVisible();
  await expect(window.getByText(maker, { exact: true }).last()).toBeVisible();
  // The name stands in where there is none.
  await expect(window.getByRole("img", { name: title })).toHaveCount(1);
});

test("an item leads to its artist, and the artist back to it", async ({
  page,
}) => {
  await page.goto("/explore");
  const cards = await shownCards(page.getByRole("tabpanel"));
  const { title, maker, href } = await generated(
    "The item",
    fc.constantFrom(...cards),
  );
  await page.waitForLoadState("networkidle");
  await page.locator(`h3 a[href="${href}"]`).click();
  await expect(page).toHaveURL(href);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(title);
  await page.getByRole("main").getByRole("link", { name: maker }).click();
  await expect(page).toHaveURL(/\/artists\//);
  await expect(heading).toHaveText(maker);
  await page
    .getByRole("region", { name: "Merch" })
    .locator(`h3 a[href="${href}"]`)
    .click();
  await expect(heading).toHaveText(title);
});

test("an item or an artist that is not there is not found", async ({
  page,
}) => {
  const id = await generated("The id", fc.uuid());
  for (const kind of ["items", "artists"]) {
    const response = await page.goto(`/${kind}/${id}`);
    expect(response?.status()).toBe(404);
  }
});

/** What is pressed or chosen on the shelf, and what it finds. */
const shelf = (page: Page) => page.getByRole("tabpanel");

test("the kinds of merch share all of it between them", async ({ page }) => {
  await page.goto("/explore");
  const all = await shownCards(shelf(page));
  await page.waitForLoadState("networkidle");
  const kinds = page
    .getByRole("group", { name: "Category" })
    .getByRole("button");
  const found: string[] = [];
  for (let index = 1; index < (await kinds.count()); index += 1) {
    await kinds.nth(index).click();
    await expect(page).toHaveURL(/category=/);
    const cards = shelf(page).locator("h3 a");
    const shown = await cards.evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? ""),
    );
    found.push(...shown);
    // Only what was looked for is there after a refresh.
    if (index === 1) {
      await page.reload();
      await expect(cards).toHaveCount(shown.length);
      await expect(kinds.first()).toBeVisible();
    }
  }
  expect(found.sort()).toEqual(all.map(({ href }) => href).sort());
  await kinds.first().click();
  await expect(page).toHaveURL("/explore");
});

test("merch of a convention is what its page has too", async ({ page }) => {
  await page.goto("/explore");
  await shownCards(shelf(page));
  await page.waitForLoadState("networkidle");
  const choice = page.getByRole("combobox", { name: "Convention" });
  await choice.click();
  const options = page.getByRole("option");
  const index = await generated(
    "The convention",
    fc.integer({ min: 1, max: (await options.count()) - 1 }),
  );
  const name = (await options.nth(index).textContent()) ?? "";
  await options.nth(index).click();
  await expect(page).toHaveURL(/convention=/);
  const found = await shownCards(shelf(page));
  const slug = new URL(page.url()).searchParams.get("convention") ?? "";
  await page.goto(`/events/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  expect(
    await shownCards(page.getByRole("region", { name: "Merch there" })),
  ).toEqual(found);
});

test("only what is available stays when that is looked for", async ({
  page,
}) => {
  await page.goto("/explore");
  const all = await shownCards(shelf(page));
  await page.waitForLoadState("networkidle");
  const gone = await shelf(page).getByText("Sold out").count();
  expect(gone).toBeGreaterThan(0);
  await shelf(page).getByRole("button", { name: "Available" }).click();
  await expect(shelf(page).getByText("Sold out")).toHaveCount(0);
  expect(await shownCards(shelf(page))).toHaveLength(all.length - gone);
});

test("a filter for what is gone is not looked at", async ({ page }) => {
  await page.goto("/explore");
  const all = await shownCards(shelf(page));
  const id = await generated("The id", fc.uuid());
  await page.goto(`/explore?category=${id}&convention=${id}&series=${id}`);
  expect(await shownCards(shelf(page))).toEqual(all);
});

test("a piece shows its price in its own currency, as each language writes it", async ({
  page,
}) => {
  test.slow();
  const [low, high] = await generated(
    "The amounts",
    fc.tuple(fc.nat(100_000), fc.nat(100_000)),
  );
  const price = {
    currency: await generated(
      "The currency",
      fc.oneof(
        fc.constantFrom(...Intl.supportedValuesOf("currency")),
        fc.stringMatching(/^[A-Z]{3}$/),
      ),
    ),
    from: Math.min(low, high),
    to: Math.max(low, high),
  };
  await page.route(
    ({ pathname }) => pathname.startsWith("/rpc"),
    async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({
        response,
        body: body.replaceAll(
          /"price":(?:null|\{[^}]*\})/g,
          `"price":${JSON.stringify(price)}`,
        ),
      });
    },
  );
  for (const { code, label } of languages) {
    await page.goto("/");
    await chooseInNavbar(page, label);
    await page.goto("/following");
    const cards = await shownCards(page.getByRole("tabpanel"));
    const { href } = await generated("The item", fc.constantFrom(...cards));
    const piece = page.locator("div", {
      has: page.locator(`h3 a[href="${href}"]`),
    });
    // Asked of the browser, which may write one otherwise than Node does.
    const written = await page.evaluate(
      ({ currency, from, to, tag }) => {
        const format = new Intl.NumberFormat(tag, {
          style: "currency",
          currency,
        });
        return from === to ? format.format(from) : format.formatRange(from, to);
      },
      { ...price, tag: formattingTag[code] },
    );
    await expect(
      piece.last().getByText(written, { exact: true }),
    ).toBeVisible();
  }
  // Cards are read again behind the page, also as the test ends.
  await page.unrouteAll({ behavior: "wait" });
});

test("what has no known price shows none", async ({ page }) => {
  const tab = await generated(
    "The tab",
    fc.constantFrom("artists", "characters"),
  );
  await page.goto(`/following?tab=${tab}`);
  const panel = page.getByRole("tabpanel");
  await shownCards(panel);
  await expect(panel.getByText(/\p{Sc}\s?\d|\d\s?\p{Sc}/u)).toHaveCount(0);
});

test("each picture of an item is shown large when it is chosen", async ({
  page,
}) => {
  // The seed gives this one as many as there can be.
  await page.goto("/items/3");
  await page.waitForLoadState("networkidle");
  const small = page.getByRole("button", { name: /^Show image \d+$/ });
  const count = await small.count();
  expect(count).toBeGreaterThan(1);
  const turns = await generated(
    "The turns",
    fc.array(fc.nat(count - 1), { minLength: 1, maxLength: 2 * count }),
  );
  for (const turn of turns) {
    await small.nth(turn).click();
    await expect(small.nth(turn)).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("img", { name: `, image ${String(turn + 1)}` }),
    ).toBeVisible();
  }
});

test("every category on the first page leads to Explore", async ({ page }) => {
  await page.goto("/");
  const categories = page
    .getByRole("main")
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Browse by category" }) })
    .getByRole("link");
  const count = await categories.count();
  expect(count).toBeGreaterThan(1);
  for (let index = 0; index < count; index += 1) {
    await categories.nth(index).click();
    // The last link of the row leads to all.
    await expect(page).toHaveURL(/\/explore(?:\?category=[^&]+)?$/);
    await page.goBack();
  }
});

test("a page that does not exist leads home and to Explore", async ({
  page,
}) => {
  const name = await generated(
    "The address",
    fc.stringMatching(/^[a-z]{12,20}$/),
  );
  for (const [label, to] of [
    ["Go home", "/"],
    ["Explore Merch", "/explore"],
  ] as const) {
    const response = await page.goto(`/${name}`);
    expect(response?.status()).toBe(404);
    await page.getByRole("main").getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(to);
  }
});

test("a gallery that can't load says so, and the rest still works", async ({
  page,
}) => {
  const isAsked = ({ pathname }: URL) => pathname.startsWith("/rpc");
  await page.route(isAsked, (route) => route.abort());
  await page.goto("/following");
  const why = "The server did not answer. Try again in a moment.";
  await expect(page.getByRole("tabpanel").getByText(why)).toBeVisible();

  // Nor is nothing said to be found where nobody could look.
  await page.goto("/explore?q=a");
  await expect(page.getByText(why).first()).toBeVisible();
  await expect(page.getByText("Nothing matched.")).toHaveCount(0);
  await page.goto("/following");
  await page.unroute(isAsked);
  await page.reload();
  await shownCards(page.getByRole("tabpanel"));
});

for (const language of ["English", "Français", "日本語"]) {
  test(`every page fits the narrowest phone, in ${language}`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");
    await chooseInNavbar(page, language);
    for (const address of [
      "/",
      "/explore",
      "/explore?q=a",
      "/explore?type=characters",
      "/items/1",
      "/artists/1",
      ...KINDS.map((tab) => `/following?tab=${tab}`),
      "/settings",
      "/nothing-here",
    ]) {
      await page.goto(address, { waitUntil: "networkidle" });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        address,
      ).toBe(320);
    }
  });
}
