import type { BrowserContext, Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { FakeDrive } from "./drive";

/** The effects of someone on two computers, by way of their drive. */

test.beforeEach(() => {
  test.setTimeout(180_000);
});

const added = (page: Page) =>
  page.getByRole("list", { name: "Added by you" }).getByRole("listitem");
const offers = (page: Page) =>
  page.getByRole("list", { name: "In your drive" }).getByRole("listitem");
const button = (page: Page, name: string) => page.getByRole("button", { name });
const keeps = (page: Page) =>
  page.getByRole("switch", { name: "Keep what I added in my drive" });

async function start(context: BrowserContext, drive: FakeDrive) {
  await drive.serve(context);
  const page = await context.newPage();
  await page.goto("/plugins");
  await expect(keeps(page)).toBeDisabled();
  await page.goto("/settings?section=drive");
  await button(page, "Connect drive").click();
  await expect(button(page, "Disconnect drive")).toBeVisible();
  await page.goto("/plugins");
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
  await mine.goto("/plugins?show=marketplace");
  await button(mine, "Add Pixelate").click();
  await expect(mine.getByText("Adding…")).toBeHidden({ timeout: 40_000 });
  await mine.goto("/plugins");
  await expect(mine.getByText("The drive has nothing")).toBeVisible();
  expect(drive.files.size).toBe(0);
  await keeps(mine).click();
  await expect.poll(() => drive.files.size).toBe(1);
  const { path, text } = fileOf(drive);
  expect(path).toMatch(/^Fade\/Plugins\/.+\.json$/);

  const theirs = await start(await browser.newContext(), drive);
  await expect(offers(theirs)).toHaveCount(1);
  await expect(added(theirs)).toHaveCount(0);
  await button(theirs, "Add Pixelate").click();
  await expect(added(theirs)).toHaveCount(1);
  await expect(offers(theirs)).toHaveCount(0);
  await expect(theirs.getByRole("switch", { name: "Pixelate" })).toBeChecked({
    timeout: 40_000,
  });

  // The other one changes its code, and this one is asked.
  drive.replace(path, Buffer.from(text.replaceAll("Pixelate", "Mosaic")));
  await theirs.reload();
  await expect(
    theirs.getByText("You changed Pixelate on another device."),
  ).toBeVisible();
  expect(fileOf(drive).text).toContain("Mosaic");
  await button(theirs, "Take the other version of Pixelate").click();
  await expect(theirs.getByRole("switch", { name: "Mosaic" })).toBeVisible({
    timeout: 40_000,
  });

  // On the first, its own can be kept, and goes to the drive again.
  await mine.reload();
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
  await expect(offers(theirs)).toHaveCount(1, { timeout: 20_000 });
  await button(theirs, "Remove Pixelate from the drive").click();
  await expect(offers(theirs)).toHaveCount(0);
  expect(drive.files.size).toBe(0);
});
