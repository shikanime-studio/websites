import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import * as fc from "fast-check";
import { allowInWindow } from "../testings/allowing";
import { headerLink, startProject, withoutFolders } from "../testings/fade";
import { enterApp, person } from "../testings/people";

/**
 * A photo goes from Fade to someone without an account, with a link of
 * Transfert. Nothing stands in for any of the apps.
 */

test("a photo is sent from Fade with a link", async ({ browser }) => {
  test.setTimeout(600_000);
  const title = await generated(
    "The name",
    fc.stringMatching(/^[A-Z][a-z]{5,9}$/),
  );
  const sender = await person(browser);
  const { page } = sender;
  const dialog = page.getByRole("dialog", { name: /with a link$/ });
  await withoutFolders(page);
  await enterApp(sender, "fade");

  await test.step("they open a photo", () => startProject(page, title));

  const link =
    await test.step("they send it, without leaving Fade", async () => {
      await headerLink(page, "Export").click();
      const before = page.url();
      await page
        .getByRole("button", { name: "A Transfert link", exact: true })
        .click();
      await allowInWindow(dialog, "Transfert");
      await expect(
        dialog.getByRole("textbox", { name: "Name", exact: true }),
      ).toHaveValue(title, { timeout: 30_000 });
      await dialog.getByRole("button", { name: "Get a link" }).click();
      await expect(dialog.getByText("Link ready")).toBeVisible({
        timeout: 180_000,
      });
      const address = (await dialog.locator("code").textContent()) ?? "";
      await dialog.getByRole("button", { name: "Done" }).click();
      expect(page.url()).toBe(before);
      return address;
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
