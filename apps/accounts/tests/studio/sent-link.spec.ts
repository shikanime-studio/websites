import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { ownBrowser } from "@shikanime-studio/config/own-browser";
import { developmentSite } from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { answer, enterApp, person } from "./people";

/**
 * A photo goes from Fade to someone without an account, with a link of
 * Transfert. Nothing stands in for any of the apps.
 */

const picture = "_DSC0385.JPG";
const path = new URL(
  `../../../fade/tests/e2e/fixtures/${picture}`,
  import.meta.url,
).pathname;

test("a photo is sent from Fade with a link, once that is allowed", async ({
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
      await page.goto(`${developmentSite("fade")}/projects?new=true`);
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

  const sending = page.getByRole("dialog", { name: "Send with Transfert" });
  await test.step("they allow it in another tab, which closes", async () => {
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Export" })
      .click();
    await page.getByRole("button", { name: "Send with a link" }).click();
    const opened = page.context().waitForEvent("page");
    await sending.getByRole("button", { name: "Allow it" }).click();
    const tab = await opened;
    const closed = tab.waitForEvent("close");
    await answer(tab, "Allow").catch((error: unknown) => {
      if (!tab.isClosed()) throw error;
    });
    await closed;
    const goOn = sending.getByRole("button", { name: "I'm back, go on" });
    await expect(async () => {
      if (await goOn.isVisible()) await goOn.click({ timeout: 2000 });
      await expect(sending.getByLabel("Name", { exact: true })).toHaveValue(
        title,
        { timeout: 5000 },
      );
    }).toPass();
  });

  const link = await test.step("they get a link", async () => {
    await sending.getByRole("button", { name: "Get a link" }).click();
    await expect(sending.getByText("Link ready")).toBeVisible({
      timeout: 180_000,
    });
    return sending.locator("code").textContent();
  });

  await test.step("whoever has it gets the photo", async () => {
    const context = await ownBrowser(browser);
    const other = await context.newPage();
    await other.goto(link ?? "", { waitUntil: "networkidle" });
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
