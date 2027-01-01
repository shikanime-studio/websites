import type { BrowserContext, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { FakeDrive } from "../testings/drive";

/** The effects of someone on two computers, by way of their drive. */

test.beforeEach(() => {
  test.setTimeout(300_000);
});

/** Those of the list that this device has from someone. */
const added = (page: Page) =>
  page
    .getByRole("list", { name: "Modules" })
    .getByRole("listitem")
    .filter({ hasText: "Added by you" });
const offers = (page: Page) =>
  page.getByRole("list", { name: "In your drive" }).getByRole("listitem");
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
/** What leads to the page of one that was added. */
const pageOf = (of: Page, name: string) =>
  added(of).getByRole("link", { name, exact: true });
const keeps = (page: Page) =>
  page.getByRole("switch", { name: "Keep what I added in my drive" });

/**
 * Waits until an effect draws. Without a graphics card, on a busy machine, the
 * first drawing can take longer than Fade waits. It says so, and then this does
 * what a person would: try again.
 */
async function made(page: Page, name: string) {
  const again = button(page, /^Try .+ again$/);
  const effect = page.getByRole("switch", { name });
  await expect(async () => {
    if (await again.isVisible()) await again.click();
    await expect(effect).toBeChecked({ timeout: 5_000 });
  }).toPass({ timeout: 90_000 });
}

async function start(context: BrowserContext, drive: FakeDrive) {
  await drive.serve(context);
  const page = await context.newPage();
  await page.goto("/modules");
  await expect(keeps(page)).toBeDisabled();
  await page.goto("/settings?section=drive");
  await button(page, "Connect drive").click();
  await expect(button(page, "Disconnect drive")).toBeVisible();
  await page.goto("/modules");
  await expect(keeps(page)).toBeEnabled();
  return page;
}

/** What is in the only file of the drive, and a way to change it. */
function fileOf(drive: FakeDrive) {
  const [path, bytes] = [...drive.files][0]!;
  return { path, text: bytes.toString() };
}

test("an effect goes to another computer when both sides say so", async ({
  browser,
}) => {
  const drive = new FakeDrive();
  const mine = await start(await browser.newContext(), drive);
  await mine.goto("/modules");
  await mine.getByRole("switch", { name: "Pixelate", exact: true }).click();
  await made(mine, "Pixelate");
  await mine.goto("/modules");
  await expect(mine.getByText("The drive has nothing")).toBeVisible();
  expect(drive.files.size).toBe(0);
  await keeps(mine).click();
  await expect.poll(() => drive.files.size).toBe(1);
  const { path, text } = fileOf(drive);
  expect(path).toMatch(/^Fade\/Plugins\/.+\.json$/);

  const theirs = await start(await browser.newContext(), drive);
  await expect(offers(theirs)).toHaveCount(1);
  await expect(added(theirs)).toHaveCount(0);
  // The one of the marketplace is there to add as well, further up.
  await offers(theirs).getByRole("button", { name: "Add Pixelate" }).click();
  await expect(added(theirs)).toHaveCount(1);
  await expect(offers(theirs)).toHaveCount(0);
  await made(theirs, "Pixelate");

  // The other one changes its code, and this one is asked.
  drive.replace(path, Buffer.from(text.replaceAll("Pixelate", "Mosaic")));
  await theirs.reload();
  await pageOf(theirs, "Pixelate").click();
  await expect(
    theirs.getByText("You changed Pixelate on another device."),
  ).toBeVisible();
  expect(fileOf(drive).text).toContain("Mosaic");
  await button(theirs, "Take the other version of Pixelate").click();
  await made(theirs, "Mosaic");

  // On the first, its own can be kept, and goes to the drive again.
  await mine.reload();
  await pageOf(mine, "Pixelate").click();
  await button(mine, "Keep this version of Pixelate").click();
  await expect
    .poll(() => fileOf(drive).text, { timeout: 20_000 })
    .not.toContain("Mosaic");

  // Deleted on both, and then in the drive.
  await button(theirs, "Delete Mosaic").first().click();
  await theirs
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete Mosaic" })
    .click();
  await theirs.goto("/modules");
  await expect(offers(theirs)).toHaveCount(1, { timeout: 20_000 });
  await button(theirs, "Remove Pixelate from the drive").click();
  await expect(offers(theirs)).toHaveCount(0);
  expect(drive.files.size).toBe(0);
});
