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

/** A convention has a page of its own: conventions.spec.ts looks at those. */
const IN_A_WINDOW = KINDS.filter((tab) => tab !== "events");

const NAMES = {
  merchs: "Merchs",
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

test("every kind on Explore leads to all of it, which can be sent to someone", async ({
  page,
}) => {
  test.slow();
  const main = page.getByRole("main");
  for (const kind of KINDS) {
    await page.goto(`/following?tab=${kind}`);
    const all = await shownCards(page.getByRole("tabpanel"));
    await page.goto("/explore");
    await page.waitForLoadState("networkidle");
    await main.locator(`a[href="/explore?type=${kind}"]`).click();
    await expect(page).toHaveURL(`/explore?type=${kind}`);
    const title = page.getByRole("heading", { level: 1, name: NAMES[kind] });
    await expect(title).toBeVisible();
    expect(await shownCards(main)).toEqual(all);

    await page.reload();
    await expect(title).toBeVisible();
    expect(await shownCards(main)).toEqual(all);
    await page.goBack();
    await expect(page).toHaveURL("/explore");
    await expect(title).toHaveCount(0);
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

test("an item says what it is, who makes it and shows its pictures", async ({
  page,
}) => {
  const tab = await generated("The tab", fc.constantFrom(...IN_A_WINDOW));
  await page.goto(`/following?tab=${tab}`);
  const panel = page.getByRole("tabpanel");
  const cards = await shownCards(panel);
  const { title, maker, href } = await generated(
    "The item",
    fc.constantFrom(...cards),
  );
  await page.waitForLoadState("networkidle");
  // The name stands in where there is none.
  const pictures = await panel
    .locator(`a[href="${href}"]`)
    .getByRole("img")
    .count();
  await panel.locator(`h3 a[href="${href}"]`).click();

  const window = page.getByRole("dialog", { name: title });
  await expect(window.getByRole("heading", { name: title })).toBeVisible();
  await expect(window.getByText(maker, { exact: true }).last()).toBeVisible();
  // An artist's own portrait has their name too.
  await expect(window.getByRole("img", { name: title })).toHaveCount(
    title === maker ? pictures + 1 : pictures,
  );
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
    await page.goto(`/following?open=${encodeURIComponent(href)}`);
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
      page.getByRole("dialog").getByText(written, { exact: true }),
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
  const cards = await shownCards(page.getByRole("tabpanel"));
  const { title, href } = await generated(
    "The card",
    fc.constantFrom(...cards),
  );
  await page.goto(`/following?tab=${tab}&open=${encodeURIComponent(href)}`);
  const window = page.getByRole("dialog", { name: title });
  await expect(window.getByRole("heading", { name: title })).toBeVisible();
  await expect(window.getByText(/\p{Sc}\s?\d|\d\s?\p{Sc}/u)).toHaveCount(0);
});

test("the pictures of an item turn both ways, round and round", async ({
  page,
}) => {
  await page.goto("/following");
  await shownCards(page.getByRole("tabpanel"));
  await page.waitForLoadState("networkidle");
  const frames = page
    .getByRole("tabpanel")
    .locator(".group")
    .filter({ has: page.getByRole("button", { name: "Next image" }) });
  const frame = frames.nth(
    await generated("The item", fc.nat((await frames.count()) - 1)),
  );
  const pictures = frame.getByRole("img");
  const count = await pictures.count();
  const turns = await generated(
    "The turns",
    fc.array(fc.constantFrom("Next image", "Previous image"), {
      minLength: count,
      maxLength: 2 * count,
    }),
  );
  let shown = 0;
  await frame.hover();
  for (const name of turns) {
    await frame.getByRole("button", { name }).click();
    shown = (shown + (name === "Next image" ? 1 : count - 1)) % count;
    await expect(pictures.nth(shown)).toBeInViewport({ ratio: 0.6 });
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
    await expect(page).toHaveURL("/explore");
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
