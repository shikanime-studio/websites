import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { FakeDrive } from "./drive";
import { createProject, fixture, photo, slider } from "./folder";

/** Working on photos of the drive on a phone, which has no folder of its own. */

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const at = (name: string) => `Fade/shoot/${name}`;
/** Named after the photo, as the first device does. */
const editsOf = (name: string) => `${at(name)}.fade.json`;

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
    localStorage.setItem("fade-drive-kind", `"studio"`);
  });
});

function shoot() {
  const drive = new FakeDrive();
  for (const name of [first, second]) {
    drive.put(at(name), Buffer.from(fixture(name).bytes));
  }
  return drive;
}

async function openShoot(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Choose from drive" });
  // A new dev server may reload the page in the middle of the first load.
  await expect(async () => {
    await page.goto("/projects?new=true");
    await page.getByRole("button", { name: "Choose from drive" }).click();
    await dialog.getByRole("button", { name: "Fade" }).click({ timeout: 5000 });
  }).toPass({ timeout: 60_000 });
  const open = dialog.getByRole("button", { name: "Choose this folder" });
  await expect(open).toBeDisabled();
  await dialog.getByRole("button", { name: "shoot" }).click();
  await expect(dialog.getByText("2 files")).toBeVisible();
  await open.click();
  await expect(dialog).toBeHidden();
  await createProject(page);
  await expect(photo(page, first)).toBeVisible({ timeout: 20_000 });
}

test("a folder of the drive opens, is edited, and is downloaded once", async ({
  context,
  page,
}) => {
  const drive = shoot();
  await drive.serve(context);
  await openShoot(page);

  await page.getByRole("button", { name: "Color", exact: true }).click();
  await page.getByRole("tab", { name: "Light" }).click();
  await slider(page, "Exposure").press("ArrowRight");
  await expect
    .poll(() => drive.files.has(editsOf(first)), { timeout: 20_000 })
    .toBe(true);
  const value = await slider(page, "Exposure").getAttribute("aria-valuenow");
  expect(value).not.toBe("0");

  await page.reload();
  await expect(photo(page, first)).toBeVisible({ timeout: 20_000 });
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    value!,
  );
  expect(drive.downloads.get(at(first))).toBe(1);
  // Only edits were added, and the photos are as they were.
  expect([...drive.files.keys()].sort()).toEqual(
    [at(first), editsOf(first), at(second)].sort(),
  );

  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("tab", { name: "Drive" }).click();
  await expect(page.getByText("Everything is synced")).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Sync this project" }),
  ).toBeChecked();
});

test("a drive that does not answer can be asked again", async ({
  context,
  page,
}) => {
  const drive = shoot();
  await drive.serve(context);
  await openShoot(page);

  drive.isOpen = false;
  await page.reload();
  await expect(page.getByText("The drive does not answer")).toBeVisible({
    timeout: 20_000,
  });
  drive.isOpen = true;
  await page.getByRole("button", { name: "Try shoot again" }).click();
  await expect(photo(page, first)).toBeVisible({ timeout: 20_000 });
});

test("an export goes beside the photos, and replaces none", async ({
  context,
  page,
}) => {
  const drive = shoot();
  await drive.serve(context);
  await openShoot(page);
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const save = page.getByRole("button", { name: "Save to drive" });
  const result = page.getByRole("status", { name: "Drive result" });
  const isJpeg = (name: string) =>
    drive.files
      .get(at(`Exports/${name}`))!
      .subarray(0, 2)
      .toString("hex") === "ffd8";
  for (const name of ["_DSC0385.jpg", "_DSC0385 (2).jpg"]) {
    await save.click();
    await expect(result).toHaveText(
      `Saved in the drive as ${name}, under Exports`,
      { timeout: 20_000 },
    );
    expect(isJpeg(name)).toBe(true);
  }

  drive.isOpen = false;
  await save.click();
  await expect(result).toContainText("signed out of Transfert", {
    timeout: 20_000,
  });
});
