import { expect, test } from "@playwright/test";
import {
  fixture,
  groupTab,
  openFolder,
  photo,
  press,
  search,
  slider,
  versions,
} from "./folder";

/** Finding and doing things by their name, without a mouse. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

test.beforeEach(async ({ page }) => {
  await openFolder(page, names.map(fixture));
});

test("a slider is found in any workspace, and set by typing", async ({
  page,
}) => {
  await search(page, "exposure 0.5");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    "0.5",
  );
  await expect(versions(page).first()).toContainText("Exposure 0.50");

  // In another workspace, ready for the arrow keys.
  await search(page, "dehaze");
  await expect(slider(page, "Dehaze")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(slider(page, "Dehaze")).not.toHaveAttribute(
    "aria-valuenow",
    "0",
  );

  // One of a group that is not on screen.
  await search(page, "mixer blue saturation");
  await expect(groupTab(page, "Color")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.locator(":focus")).toHaveAttribute("role", "slider");
});

test("photos, versions, steps and panels are found by name", async ({
  page,
}) => {
  await search(page, "0455");
  await expect(photo(page, names[1])).toBeVisible();
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);
  await search(page, "original");
  await expect(versions(page).last()).toHaveAttribute("aria-current", "true");

  await search(page, "add radial");
  await expect(slider(page, "Center X")).toBeVisible();
  await search(page, "hide versions");
  await expect(versions(page)).toHaveCount(0);
  await search(page, "versions right");
  const { width } = page.viewportSize()!;
  // It has no place for a moment, while it goes to the other side.
  await expect
    .poll(async () => (await versions(page).first().boundingBox())?.x ?? 0)
    .toBeGreaterThan(width / 2);
});

test("nothing happens when the search is closed", async ({ page }) => {
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.keyboard.type("banana");
  await expect(page.getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Search" })).toHaveCount(0);
  await expect(versions(page)).toHaveCount(1);
});

test("every letter of a long search counts, however fast it is typed", async ({
  page,
}) => {
  const panel = page.getByRole("region", { name: "Vectorscope", exact: true });
  const field = page
    .getByRole("dialog", { name: "Search" })
    .getByRole("combobox");
  for (const side of ["left", "right", "left"]) {
    await page.keyboard.press("Control+k");
    await expect(field).toBeFocused();
    // Enter comes before anything was found, and takes what is found then.
    await page.keyboard.type(`Move Vectorscope to the ${side}`);
    await page.keyboard.press("Enter");
    await expect(field).toHaveCount(0);
    const isLeft = async () => (await panel.boundingBox())?.x === 0;
    await expect.poll(isLeft).toBe(side === "left");
  }
});
