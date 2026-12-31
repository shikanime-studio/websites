import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import {
  addLink,
  chooseHandle,
  planSortie,
  showOnLinks,
} from "../testings/links";
import { enterApp, person } from "../testings/people";

/** Someone makes a page of links, puts a sortie on it, and sends it around. */

const accounts = developmentSite("accounts");
const links = developmentSite("links");
const sorties = developmentSite("sorties");

const rows = (page: Page) => page.getByRole("main").getByRole("listitem");

/** Presses one thing in the menu of a link. */
async function doWith(page: Page, name: string, what: string) {
  await page.getByRole("button", { name: `More for ${name}` }).click();
  await page.getByRole("menuitem", { name: what }).click();
}

test("a page of links with a sortie on it", async ({ browser }) => {
  test.setTimeout(400_000);
  const handle = `p${randomUUID().slice(0, 8)}`;
  const who = await person(browser, { viewport: { width: 390, height: 844 } });
  const { page } = who;

  await test.step("they make their page", async () => {
    await enterApp(who, "links");
    await expect(
      page.getByRole("link", { name: "Choose your handle" }),
    ).toHaveAttribute("href", `${accounts}/settings/profile`);
    for (const [url, name] of [
      ["github.com/ghost", "GitHub"],
      ["example.com/me", "example.com"],
    ] as const) {
      await addLink(page, url, "");
      await expect(rows(page).filter({ hasText: name })).toBeVisible();
    }
    await doWith(page, "example.com", "Move up");
    await expect(rows(page).first()).toContainText("example.com");
  });

  await test.step("they get an address", async () => {
    await chooseHandle(page, handle);
    await page.goto(links);
    await expect(page.getByText(`/${handle}`)).toBeVisible();
  });

  await test.step("they show its QR code, and keep it as a picture", async () => {
    await page.getByRole("button", { name: "QR code" }).click();
    const shown = page.getByRole("dialog", { name: "QR code" });
    await expect(shown.getByRole("img", { name: "QR code" })).toBeVisible();
    await expect(shown).toContainText(`/${handle}`);
    const saving = page.waitForEvent("download");
    await shown.getByRole("button", { name: "Save as a picture" }).click();
    const picture = await saving;
    expect(picture.suggestedFilename()).toBe(`${handle}.png`);
    await page.goBack();
    await expect(shown).toHaveCount(0);
  });

  const title = "Picnic by the river";
  await test.step("they show a sortie on it", async () => {
    await enterApp(who, "sorties");
    await planSortie(page, title);
    await showOnLinks(page);
    await expect(rows(page).filter({ hasText: title })).toBeVisible();
  });

  await test.step("everyone with the address sees it", async () => {
    const context = await ownBrowser(browser);
    const other = await context.newPage();
    const response = await other.goto(`${links}/${handle}`);
    expect(response?.status()).toBe(200);
    await expect(other).toHaveTitle(who.name);
    await expect(rows(other)).toHaveCount(3);
    await expect(rows(other).first()).toContainText("example.com");
    await expect(rows(other).filter({ hasText: title })).toContainText(
      /\d{1,2} \w{3}, 14:00/,
    );
    await expect(other.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await rows(other).getByRole("link", { name: title }).click();
    await other.waitForURL(`${sorties}/s/**`);
    await expect(other.getByRole("heading", { level: 1 })).toHaveText(title);
  });

  await test.step("a link that is removed is gone for everyone", async () => {
    await doWith(page, "GitHub", "Remove");
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Remove" })
      .click();
    await expect(rows(page)).toHaveCount(2);
    await page.goto(`${links}/${handle}`);
    await expect(rows(page)).toHaveCount(2);
  });
});
