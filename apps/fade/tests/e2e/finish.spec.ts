import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { button, listedPhoto } from "../testings/controls";
import { filtered } from "../testings/filtered";
import {
  choose,
  enter,
  enterLibrary,
  fixture,
  openDetails,
  openFolder,
  openOnPhone,
  select,
  versions,
} from "../testings/folder";

/** A whole shoot, from what the camera saved to finished files, in one go. */

const street = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");

const result = (page: Page) =>
  page.getByRole("status", { name: "Shoot result" });
const part = (page: Page, name: string) =>
  page.getByRole("switch", { name, exact: true });
const filesIn = (page: Page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("out", { create: true });
    const names: string[] = [];
    for await (const name of folder.keys()) names.push(name);
    return names;
  });

test("the best photos of a shoot are edited, matched and exported by one press", async ({
  page,
}) => {
  await page.goto("/");
  // Without what the camera wrote, they were all taken just now: one scene.
  const first = await filtered(page, street, "1.jpg", "none");
  const blurred = await filtered(page, street, "2.jpg", "blur(4px)");
  // The other way round it isn't the same pose, but still the same place.
  const dark = await filtered(
    page,
    street,
    "3.jpg",
    "brightness(0.7) sepia(0.3)",
    true,
  );
  const elsewhere = await filtered(page, other, "4.jpg", "none");
  await openFolder(page, [first, blurred, dark, elsewhere]);
  await page.evaluate(() => {
    Object.assign(window, {
      showDirectoryPicker: async () => {
        const root = await navigator.storage.getDirectory();
        return root.getDirectoryHandle("out", { create: true });
      },
    });
  });
  await enterLibrary(page, "Finish a shoot");
  await choose(page, "Preset", "Golden hour");
  await part(page, "Crop automatically").click();
  await part(page, "Export at the end").click();
  await button(page, "Finish 4 photos").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Stop finishing")).toBeFocused();
  await expect(result(page)).toHaveText("Finished 3 of 4 photos", {
    timeout: 180_000,
  });
  // The blurred one was left out, and is still there.
  expect((await filesIn(page)).sort()).toEqual(["1.jpg", "3.jpg", "4.jpg"]);
  await expect(listedPhoto(page, blurred.name)).toBeVisible();

  // All of it is one version of each photo, and one thing to undo.
  await page.keyboard.press("Escape");
  await select(page, dark.name);
  await enter(page, "Color");
  const graph = page.getByRole("list", { name: "Graph" });
  await expect(graph).toContainText("Golden hour");
  await expect(graph).toContainText("Match colors");
  await expect(versions(page)).toHaveCount(2);
  await expect(versions(page).first()).toContainText("Finish a shoot");
  // What shows something else has nothing to go by.
  await select(page, elsewhere.name);
  await expect(graph).toContainText("Golden hour");
  await expect(graph).not.toContainText("Match colors");
});

test("it says why it can't start, and stops without a trace", async ({
  page,
}) => {
  await openFolder(page, [street, other]);
  await enterLibrary(page, "Finish a shoot");
  await part(page, "Keep only the best").click();
  await part(page, "Match colors in each scene").click();
  const start = button(page, "Finish 2 photos");
  await expect(start).toBeDisabled();
  await expect(result(page)).toHaveText("Switch on what to do first.");
  await part(page, "Match colors in each scene").click();
  await start.click();
  await button(page, "Stop finishing").click();
  await expect(start).toBeEnabled();
  await select(page, other.name);
  await enter(page, "Color");
  await expect(versions(page)).toHaveCount(1);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    ...{ hasTouch: true, isMobile: true },
  });

  test("a shoot gets a preset", async ({ page }) => {
    await openFolder(page, [street, other]);
    await openOnPhone(page, "Library");
    await openDetails(page);
    await page.getByRole("tab", { name: "Finish a shoot" }).tap();
    await choose(page, "Preset", "Golden hour");
    await button(page, "Finish 2 photos").tap();
    await expect(result(page)).toHaveText("Finished 2 of 2 photos", {
      timeout: 180_000,
    });
  });
});
