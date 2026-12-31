import type { Page } from "@playwright/test";
import type { AppName } from "@shikanime-studio/design/ports";
import { expect, test } from "@playwright/test";
import {
  chooseInNavbar,
  settingsKey,
} from "@shikanime-studio/config/settings-page";
import { studioApps, studioSite } from "@shikanime-studio/design/apps";
import { languages } from "@shikanime-studio/design/i18n/languages";
import {
  developmentPorts,
  developmentSite,
} from "@shikanime-studio/design/ports";
import { leaveGoogleOut } from "../testings/without-google";

/** What someone chooses in one app, and the way from each app to the others. */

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

/** Chooses a language and a theme behind the settings, over the page. */
async function choose(page: Page, language: string, theme: "dark" | "light") {
  const look = page.locator(".studio-settings-panel:popover-open");
  const choice = look.getByRole("radio", { name: themes[theme] });
  // A press before the page's scripts run changes nothing.
  await expect(async () => {
    if (!(await look.isVisible())) await settingsKey(page).click();
    // Its own label lies over it.
    await choice.check({ force: true, timeout: 2000 });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme, {
      timeout: 1000,
    });
  }).toPass({ timeout: 60_000 });
  await page.keyboard.press("Escape");
  await expect(look).toHaveCount(0);
  await chooseInNavbar(page, language);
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
        settingsKey(page),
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
