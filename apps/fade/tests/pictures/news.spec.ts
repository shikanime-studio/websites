import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { openInNavbar } from "@shikanime-studio/config/settings-page";
import { enterShared } from "../e2e/accounts";
import { FakeDrive } from "../e2e/drive";
import {
  choose,
  enter,
  fixture,
  openFolder,
  openSettings,
} from "../e2e/folder";

/** The pictures of the news: those of every app, and Fade's own. */

const News = new URL(
  "../../../../packages/foundation/src/whats-new/",
  import.meta.url,
);
const FadeNews = new URL("../../whats-new/", import.meta.url);
const Wide = { width: 960, height: 600 };
/** Has the header of a phone, in the shape that the news give a picture. */
const Small = { width: 640, height: 400 };

/** Opens the list behind the name of the app, once the page answers. */
async function openApps(page: Page) {
  await expect(async () => {
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Fade: change app" })
      .click({ timeout: 2000 });
    await expect(page.locator("#studio-apps")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.mouse.move(0, 0);
}

test("the theme and the language on a phone", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/guide");
  await page.waitForLoadState("networkidle");
  await openInNavbar(page, "theme");
  await shoot(News, page, "look");
});

test("the guide and the news, apart from the apps", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/guide");
  await openApps(page);
  await shoot(News, page, "apps");
});

test("the settings", async ({ page }) => {
  await page.setViewportSize(Wide);
  await page.goto("/settings");
  await expect(
    page
      .getByRole("navigation", { name: "Settings" })
      .getByRole("link")
      .first(),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shoot(News, page, "settings");
});

test("the arrow of what leaves the app", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/settings?section=notifications");
  const leaving = page.getByRole("link", { name: "Choose in Accounts" });
  await expect(leaving.first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await leaving.last().scrollIntoViewIfNeeded();
  await leaving.first().hover();
  await expect(page.getByText("Opens Accounts").first()).toBeVisible();
  await shoot(News, page, "leaving");
});

test("a TIFF with layers in Export", async ({ page }) => {
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await enter(page, "Export");
  await choose(page, "Format", "TIFF");
  const layers = page.getByRole("switch", { name: "Layers" });
  await layers.click();
  await expect(layers).toBeChecked();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "layers");
});

test("Boites as the drive, in the settings", async ({ context, page }) => {
  await new FakeDrive().serve(context);
  await page.setViewportSize(Wide);
  await openFolder(page, [fixture("_DSC0385.JPG")]);
  await openSettings(page, "drive");
  await page
    .getByRole("button", { name: "Connect drive", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Disconnect drive" }),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "boites");
});

test("what is wrong in Fade, and what helps", async ({ page }) => {
  await page.setViewportSize(Small);
  await page.goto("/settings?section=troubleshooting");
  await expect(
    page.getByRole("region", { name: "Nothing is wrong" }),
  ).toBeVisible();
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("Only for the picture");
    });
  });
  const wrong = page.getByRole("region", { name: "1 thing needs attention" });
  await expect(wrong).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => scrollBy(0, 48));
  await shoot(FadeNews, page, "troubleshooting");
});

test("the files of a shared project", async ({ browser }) => {
  const person = {
    ...{ sub: crypto.randomUUID(), name: "Aiko", email_verified: true },
    email: `${crypto.randomUUID()}@example.com`,
  };
  const page = await enterShared(browser, person, Wide);
  await page.getByLabel("Name of the project").fill("Figure exhibition");
  await page.getByRole("button", { name: "Make a project" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  const drive = new FakeDrive();
  drive.put("Finished/entrance.jpg", Buffer.alloc(1));
  for (const [name, size] of [
    ["entrance.arw", 24.6],
    ["first-hall.arw", 25.1],
    ["poster.jpg", 3.2],
  ] as const) {
    drive.put(name, Buffer.alloc(Math.round(size * 1e6)));
  }
  await drive.serve(page.context());
  await page.reload();
  const files = page.getByRole("list", { name: "Its files" });
  await expect(files.getByRole("listitem")).toHaveCount(4);
  await page.waitForLoadState("networkidle");
  await files.evaluate((list) => {
    scrollBy(0, list.getBoundingClientRect().top - 150);
  });
  await page.mouse.move(0, 0);
  await shoot(FadeNews, page, "shared-files");
});
