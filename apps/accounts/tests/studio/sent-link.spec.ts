import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { startProject, withoutFolders } from "../testings/fade";
import { sendFromFade } from "../testings/hand-over";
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
  await withoutFolders(page);
  await enterApp(sender, "fade");

  await test.step("they open a photo", () => startProject(page, title));

  const link = await test.step("they send it in Transfert", () =>
    sendFromFade(sender, title));

  await test.step("they go back to the photo that they sent", async () => {
    await page.getByRole("link", { name: "Back to Fade" }).click();
    await page.waitForURL(`${developmentSite("fade")}/**`);
    await expect(
      page
        .getByRole("button", { name: "A Transfert link", exact: true })
        .last(),
    ).toBeVisible({ timeout: 60_000 });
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
