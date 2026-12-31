import type { Page } from "@playwright/test";
import type { AppName } from "@shikanime-studio/design/ports";
import { expect, test } from "@playwright/test";
import { studioApps, studioSite } from "@shikanime-studio/design/apps";
import { languages } from "@shikanime-studio/design/i18n/languages";
import {
  developmentPorts,
  developmentSite,
} from "@shikanime-studio/design/ports";
import { leaveGoogleOut } from "../e2e/without-google";

/** What someone chooses in one app, and the way from each app to the others. */

const settings = /^(?:Settings|Réglages|設定)$/;
const themes = {
  dark: /^(?:Dark|Sombre|ダーク)$/,
  light: /^(?:Light|Clair|ライト)$/,
};

const isApp = (name: string): name is AppName =>
  Object.hasOwn(developmentPorts, name);
const apps = Object.keys(developmentPorts).filter(isApp);

/** It is written in English only. */
const isTranslated = (app: AppName) => app !== "docs";

/** Links has a page for each person, and none of its own. */
const addressOf = (app: AppName) =>
  `${developmentSite(app)}${app === "links" ? "/shikanime" : "/"}`;

/**
 * Chooses a language and a theme where the settings are: on a page of their
 * own, or over the page in the sites that have nothing else to set.
 */
async function choose(page: Page, language: string, theme: "dark" | "light") {
  const key = page.getByRole("banner").getByRole("link", { name: settings });
  const overKey = page
    .getByRole("banner")
    .getByRole("button", { name: settings });
  await expect(key.or(overKey)).toBeVisible();
  const isOver = await overKey.isVisible();
  const themeChoice = page.getByRole("radio", { name: themes[theme] });
  // A press before the page's scripts run changes nothing.
  await expect(async () => {
    if (!(await themeChoice.isVisible())) await key.or(overKey).click();
    // In the sites that open them over the page, its own label lies over it.
    await themeChoice.check({ force: true, timeout: 2000 });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme, {
      timeout: 1000,
    });
  }).toPass({ timeout: 60_000 });
  if (isOver) {
    await page.getByRole("link", { name: language, exact: true }).click();
    return;
  }
  const choice = page.getByRole("radio", { name: language, exact: true });
  await expect(async () => {
    await choice.click();
    await expect(choice).toBeChecked({ timeout: 1000 });
  }).toPass();
}

test.beforeEach(({ context }) => leaveGoogleOut(context));

test("the language and the theme of one app are those of all", async ({
  page,
}) => {
  test.setTimeout(600_000);
  // Each app in turn, with another language and theme than the one before.
  for (const [turn, app] of apps.filter(isTranslated).entries()) {
    const language = languages[turn % languages.length]!;
    const theme = turn % 2 === 0 ? "dark" : "light";
    await test.step(`${language.label} and ${theme}, in ${app}`, async () => {
      await page.goto(addressOf(app));
      await choose(page, language.label, theme);
      await expect(page.locator("html")).toHaveAttribute("lang", language.code);
    });
    for (const other of apps) {
      await test.step(`they are there in ${other}`, async () => {
        await page.goto(addressOf(other));
        const html = page.locator("html");
        await expect(html).toHaveAttribute(
          "lang",
          isTranslated(other) ? language.code : "en",
        );
        await expect(html).toHaveAttribute("data-theme", theme);
      });
    }
  }
});

/** Those that people sign in to. */
const withPeople = [
  "accounts",
  "boites",
  "fade",
  "reiya",
  "sorties",
  "support",
  "transfert",
] as const;

for (const width of [1280, 800, 360]) {
  test(`the corner of the navbar is the same in every app: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 });
    const cornerOf = async (app: AppName) => {
      await page.goto(addressOf(app));
      const banner = page.getByRole("banner");
      const signIn = banner
        .getByRole("button", { name: "Sign in" })
        .or(banner.getByRole("link", { name: "Sign in" }));
      const keys = [
        banner.getByRole("button", { name: "Notifications" }),
        banner.getByRole("link", { name: settings }),
        signIn,
      ];
      await expect(signIn).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      return Promise.all(keys.map((key) => key.boundingBox()));
    };
    const [first, ...others] = withPeople;
    const corner = await cornerOf(first);
    for (const app of others) expect(await cornerOf(app)).toEqual(corner);
  });
}

for (const app of apps) {
  test(`${app} leads to every other app`, async ({ page }) => {
    await page.goto(addressOf(app));
    const list = page.getByRole("navigation", { name: "Apps", exact: true });
    await expect(async () => {
      await page
        .getByRole("banner")
        .getByRole("button", { name: "change app" })
        .click();
      await expect(list).toBeVisible({ timeout: 2000 });
    }).toPass();
    const places = await list
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(places).toEqual([studioSite, ...studioApps].map(({ href }) => href));
  });
}
