import type { Page } from "@playwright/test";
import type { AppName } from "@shikanime-studio/design/ports";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import {
  developmentPorts,
  developmentSite,
} from "@shikanime-studio/design/ports";
import {
  answer,
  askToEnter,
  enterApp,
  person,
  pressUntil,
} from "../studio/people";

/**
 * Every picture of the guides of Accounts, Sorties and Transfert, each taken
 * from the app itself. The people in them are made up.
 */

const guideOf = (app: AppName) =>
  new URL(`../../../${app}/guide/`, import.meta.url);
const [accounts, sorties, transfert] = [
  guideOf("accounts"),
  guideOf("sorties"),
  guideOf("transfert"),
];

const photos = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"].map((name) =>
  fileURLToPath(
    new URL(`../../../fade/tests/e2e/fixtures/${name}`, import.meta.url),
  ),
);

const Title = "Photos in the garden";
const wide = { viewport: { width: 900, height: 680 }, deviceScaleFactor: 2 };

const emailOf = (name: string) =>
  `${name.toLowerCase()}-${randomUUID()}@example.com`;

/** Shows the addresses that people have: not this computer, not a long id. */
async function asPublished(page: Page) {
  const sites = Object.keys(developmentPorts)
    .filter((app): app is AppName => Object.hasOwn(developmentPorts, app))
    .map((app) => [developmentSite(app), `https://${app}.shikanime.studio`]);
  await page.evaluate((sites) => {
    const shown = (text: string) =>
      sites
        .reduce((all, [here, live]) => all.replaceAll(here!, live!), text)
        .replaceAll(/-[0-9a-f-]{36}@/g, "@");
    const texts = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    while (texts.nextNode()) {
      const { currentNode } = texts;
      const text = currentNode.textContent ?? "";
      if (shown(text) !== text) currentNode.textContent = shown(text);
    }
    for (const field of document.querySelectorAll("input")) {
      const value = shown(field.value);
      if (value === field.value) continue;
      field.value = value;
      // The app would write its own again as soon as it renders.
      Object.defineProperty(field, "value", { get: () => value, set() {} });
    }
  }, sites);
}

/** The window as it is, once nothing in it loads or moves. */
async function take(guide: URL, page: Page, name: string) {
  await page.waitForLoadState("networkidle");
  await page.mouse.move(0, 0);
  await asPublished(page);
  await shoot(guide, page, name);
}

test("signing in", async ({ browser, page }) => {
  await page.goto("/login");
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await take(accounts, page, "sign-in");

  const mika = await person(browser, {
    name: "Mika",
    email: emailOf("Mika"),
    ...wide,
  });
  await askToEnter(mika, "sorties");
  await take(accounts, mika.page, "allow-access");
  await answer(mika.page, "Allow");
  await mika.page.goto("/settings");
  await expect(
    mika.page.getByRole("heading", { name: "Profiles and personal details" }),
  ).toBeVisible();
  await take(accounts, mika.page, "your-account");
});

test("planning a sortie", async ({ browser }) => {
  const mika = await person(browser, {
    name: "Mika",
    email: emailOf("Mika"),
    ...wide,
  });
  const { page } = mika;
  await enterApp(mika, "sorties");
  const title = page.getByLabel("Title");
  await expect(async () => {
    await title.fill(Title);
    await expect(title).toHaveValue(Title, { timeout: 1000 });
  }).toPass();
  await take(sorties, page, "plan");

  await page.getByRole("button", { name: "Get the link" }).click();
  await page.waitForURL(/\/s\//);
  const link = page.url();
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
  await take(sorties, page, "link");

  const aoi = await person(browser, {
    name: "Aoi",
    email: emailOf("Aoi"),
    ...wide,
  });
  await enterApp(aoi, "sorties");
  await aoi.page.goto(link);
  const join = aoi.page.getByRole("button", { name: "Join", exact: true });
  await expect(join).toBeVisible();
  await take(sorties, aoi.page, "join");
  await pressUntil(join, () => expect(join).toHaveCount(0));

  await page.reload();
  const day = page.getByRole("combobox", {
    name: "Or set a time yourself",
    exact: true,
  });
  await day.fill("4 January 2027");
  await day.press("Enter");
  const time = page.getByRole("textbox", {
    name: "Or set a time yourself time",
  });
  await time.fill("14:30");
  await time.press("Enter");
  await page
    .getByRole("button", { name: "Set this time" })
    .scrollIntoViewIfNeeded();
  // With some room under it, and the whole step in view.
  await page.evaluate(() => {
    window.scrollBy({ top: 40, behavior: "instant" });
  });
  await take(sorties, page, "choose-date");
  await page.getByRole("button", { name: "Set this time" }).click();
  await expect(page.getByText(/at 14:30/).first()).toBeVisible();
  await expect(page.getByText("The date is set").first()).toBeVisible();
  await page.evaluate(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await take(sorties, page, "date-set");
});

test("sending files", async ({ browser, page: visitor }) => {
  const mika = await person(browser, {
    name: "Mika",
    email: emailOf("Mika"),
    ...wide,
  });
  const { page } = mika;
  await enterApp(mika, "transfert");
  await expect(
    page.getByRole("button", { name: "Choose files" }),
  ).toBeVisible();
  await take(transfert, page, "choose-files");

  await page.locator("input[type=file]").first().setInputFiles(photos);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(Title);
  await page
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Here is what I took. Tell me which one you like!");
  await expect(page.locator("main img").nth(2)).toBeVisible();
  await take(transfert, page, "say-more");
  await page.getByRole("button", { name: "Get a link" }).click();
  await expect(page.getByText("Link ready")).toBeVisible();
  const link = await page.getByText(/\/t\/\w+$/).textContent();
  await expect(page.locator("main img").nth(2)).toBeVisible();
  await take(transfert, page, "link-ready");

  await visitor.goto(link ?? "");
  await expect(visitor.locator("main img").nth(2)).toBeVisible();
  await take(transfert, visitor, "received");
});
