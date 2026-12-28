import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { chooseInSettings } from "@shikanime-studio/config/settings-page";
import * as fc from "fast-check";
import { FOLLOWING_TABS, isFollowingTab } from "../../src/lib/following";
import { shownCards } from "./cards";

const KINDS = {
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
  for (const tab of FOLLOWING_TABS) {
    const key = page.getByRole("tab", { name: KINDS[tab], exact: true });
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
      other.getByRole("tab", { name: KINDS[tab], exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    expect(await shownCards(other.getByRole("tabpanel"))).toEqual(cards);
    await other.close();
  }
});

test("a tab that does not exist opens the first one", async ({ page }) => {
  const tab = await generated(
    "The tab",
    fc.string({ unit: "grapheme" }).filter((text) => !isFollowingTab(text)),
  );
  await page.goto(`/following?tab=${encodeURIComponent(tab)}`);
  await expect(
    page.getByRole("tab", { name: KINDS.merchs, exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await shownCards(page.getByRole("tabpanel"));
});

test("an item says what it is, who makes it and shows its pictures", async ({
  page,
}) => {
  const tab = await generated("The tab", fc.constantFrom(...FOLLOWING_TABS));
  await page.goto(`/following?tab=${tab}`);
  const panel = page.getByRole("tabpanel");
  const cards = await shownCards(panel);
  const { title, maker, href } = await generated(
    "The item",
    fc.constantFrom(...cards),
  );
  await page.waitForLoadState("networkidle");
  const pictures = await panel.locator(`a[href="${href}"] img`).count();
  await panel.locator(`h3 a[href="${href}"]`).click();

  const window = page.getByRole("dialog", { name: title });
  await expect(window.getByRole("heading", { name: title })).toBeVisible();
  await expect(window.getByText(maker, { exact: true }).last()).toBeVisible();
  await expect(window.getByText(/^From €\d/)).toBeVisible();
  // An artist's own portrait has their name too.
  await expect(window.getByRole("img", { name: title })).toHaveCount(
    title === maker ? pictures + 1 : pictures,
  );
});

test("what has no picture shows its name in its place, opened too", async ({
  page,
}) => {
  let opened = 0;
  for (const tab of FOLLOWING_TABS) {
    await page.goto(`/following?tab=${tab}`);
    const panel = page.getByRole("tabpanel");
    for (const { title, href } of await shownCards(panel)) {
      const standIn = panel
        .locator(`a[href="${href}"]`)
        .getByRole("img", { name: title, exact: true });
      if ((await standIn.count()) === 0) continue;
      await page.goto(`/following?tab=${tab}&open=${encodeURIComponent(href)}`);
      await expect(
        page
          .getByRole("dialog", { name: title })
          .getByRole("img", { name: title, exact: true }),
      ).toHaveCount(1);
      opened += 1;
    }
  }
  expect(opened).toBeGreaterThan(0);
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
    ["Take Me Home", "/"],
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
  await expect(
    page
      .getByRole("region", { name: "Notifications" })
      .getByText("Failed to load gallery")
      .first(),
  ).toBeVisible();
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
    await chooseInSettings(page, language);
    for (const address of [
      "/",
      "/explore",
      "/explore?q=a",
      ...FOLLOWING_TABS.map((tab) => `/following?tab=${tab}`),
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
