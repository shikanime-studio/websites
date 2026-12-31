import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { sendFromFade } from "../testings/hand-over";
import { enterApp, person } from "../testings/people";

/**
 * A photo goes from Fade to someone without an account, with a link of
 * Transfert. Nothing stands in for any of the apps.
 */

const picture = "_DSC0385.JPG";
const path = new URL(
  `../../../fade/tests/e2e/fixtures/${picture}`,
  import.meta.url,
).pathname;

test("a photo is sent from Fade with a link, which stays with it", async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const title = await generated(
    "The name",
    fc.stringMatching(/^[A-Z][a-z]{5,9}$/),
  );
  const sender = await person(browser);
  const { page } = sender;
  // As on a phone, where single photos are chosen.
  await page.context().addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
  await enterApp(sender, "fade");

  await test.step("they open a photo", async () => {
    await expect(async () => {
      await page.goto(`${developmentSite("fade")}/?new=true`);
      const [chooser] = await Promise.all([
        page.waitForEvent("filechooser", { timeout: 30_000 }),
        page.getByRole("button", { name: "Choose photos" }).click(),
      ]);
      await chooser.setFiles(path);
      await page
        .getByRole("textbox", { name: "Name", exact: true })
        .fill(title, { timeout: 10_000 });
      await page
        .getByRole("button", { name: "Create project" })
        .click({ timeout: 10_000 });
      await page
        .getByRole("button", { name: `Open ${title}`, exact: true })
        .first()
        .click({ timeout: 20_000 });
      await page
        .getByRole("banner")
        .getByRole("link", { name: "Edit", exact: true })
        .click({ timeout: 20_000 });
      await expect(page.locator(`canvas[aria-label="${picture}"]`)).toBeVisible(
        { timeout: 60_000 },
      );
    }).toPass({ timeout: 240_000 });
  });

  const link = await test.step("they send it in Transfert", () =>
    sendFromFade(sender, title));

  await test.step("they go back, and the release has the link", async () => {
    await page.getByRole("link", { name: "Back to Fade" }).click();
    await page.waitForURL(`${developmentSite("fade")}/**`);
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Library", exact: true })
      .click({ timeout: 60_000 });
    await page.getByRole("button", { name: "Open Release 1" }).click();
    await expect(
      page
        .getByRole("list", { name: "Links of the release" })
        .getByRole("link", { name: link.replace(/^https?:\/\//, "") }),
    ).toHaveAttribute("href", link);
  });

  await test.step("whoever has it gets the photo", async () => {
    const context = await ownBrowser(browser);
    const other = await context.newPage();
    await other.goto(link, { waitUntil: "networkidle" });
    await expect(other.getByRole("heading", { name: title })).toBeVisible();
    const saving = other.waitForEvent("download");
    await other
      .getByRole("link", { name: /^Download/ })
      .first()
      .click();
    const saved = await saving;
    expect(saved.suggestedFilename()).toBe("_DSC0385.jpg");
    const start = readFileSync(await saved.path()).subarray(0, 2);
    expect(start.toString("hex")).toBe("ffd8");
  });
});
