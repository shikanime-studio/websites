import { expect, test } from "@playwright/test";
import { fixture, openFolder, press, select, versions } from "./folder";

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const photos = names.map(fixture);

test("edits are versioned per photo, forked, and survive a reload", async ({
  page,
}) => {
  test.setTimeout(90000);
  await openFolder(page, photos);
  await expect(versions(page)).toHaveCount(1);

  // One burst of changes is one version.
  const exposure = await press(page, "Exposure", "ArrowRight", 4);
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");
  await expect(versions(page)).toHaveCount(2);
  await expect(versions(page).first()).toContainText("Exposure 0.20");

  // A masked overlay has settings of its own.
  await page.getByRole("button", { name: "Add radial" }).click();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");
  await press(page, "Exposure", "ArrowLeft", 2);
  await expect(versions(page).first()).toContainText("Radial 1");

  // Another photo starts clean.
  await select(page, names[1]);
  await expect(versions(page)).toHaveCount(1);
  await select(page, names[0]);
  await expect(page.getByRole("button", { name: "Hide Radial 1" })).toBeVisible();

  // Going back keeps what came after.
  const before = await versions(page).count();
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect(versions(page)).toHaveCount(before + 1);
  await expect(page.getByRole("button", { name: "Hide Radial 1" })).toBeHidden();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0");

  // A fork leaves the first line of edits as it was.
  await page.getByRole("button", { name: "Fork from Exposure 0.20" }).click();
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.2");
  await expect(versions(page)).toHaveCount(2);

  // Reload before the autosave delay has passed.
  await press(page, "Exposure", "ArrowRight", 1);
  await openFolder(page, photos);
  await expect(exposure).toHaveAttribute("aria-valuenow", "0.25");
  await expect(versions(page)).toHaveCount(3);
});
