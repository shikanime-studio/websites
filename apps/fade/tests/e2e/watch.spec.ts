import type { Page } from "@playwright/test";
import type { FolderFile } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { button, graph, listedPhoto } from "../testings/controls";
import {
  choose,
  enter,
  enterLibrary,
  fixture,
  openDetails,
  openFolder,
  openOnPhone,
  saveIn,
  select,
  versions,
} from "../testings/folder";

/** Photos that another program saves in the folder of a project that is open. */

const street = fixture("_DSC0385.JPG");
const { bytes } = fixture("_DSC0455.JPG");
const named = (name: string): FolderFile => ({ name, bytes });

const watchSwitch = (page: Page) =>
  page.getByRole("switch", { name: "Watch for new photos" });
const news = (page: Page) => page.getByRole("status", { name: "New photos" });

test("photos that are saved in the folder come in with the preset", async ({
  page,
}) => {
  await openFolder(page, [street]);
  await enterLibrary(page, "Finish a shoot");
  await choose(page, "Preset", "Golden hour");
  await watchSwitch(page).click();
  await expect(news(page)).toHaveText(
    "New photos in the folder come in by themselves.",
  );
  await saveIn(page, "shoot", named("a.jpg"));
  await expect(news(page)).toHaveText("1 new photo came in");
  await expect(listedPhoto(page, "a.jpg")).toBeVisible();
  // Who doesn't look at the tools gets them too, and a list is no photo.
  await saveIn(page, "shoot", named("list.txt"));
  await saveIn(page, "shoot", named("b.jpg"));
  await expect(news(page)).toHaveText("2 new photos came in");

  await select(page, "b.jpg");
  await enter(page, "Color");
  await expect(graph(page)).toContainText("Golden hour");
  await expect(versions(page).first()).toContainText("Finish a shoot");
  await select(page, street.name);
  await expect(graph(page)).not.toContainText("Golden hour");
});

test("what Fade exports there is no new photo, and nothing comes once it is off", async ({
  page,
}) => {
  await openFolder(page, [street]);
  await enterLibrary(page, "Finish a shoot");
  await page.getByRole("switch", { name: "Export at the end" }).click();
  await watchSwitch(page).click();
  await button(page, "Finish 1 photo").click();
  await expect(page.getByRole("status", { name: "Shoot result" })).toHaveText(
    "Finished 1 of 1 photo",
    { timeout: 120_000 },
  );
  await saveIn(page, "shoot", named("a.jpg"));
  await expect(news(page)).toHaveText("1 new photo came in");
  await watchSwitch(page).click();
  await expect(news(page)).toHaveText("");
  await saveIn(page, "shoot", named("b.jpg"));
  await page.waitForTimeout(3000);
  await expect(button(page, "Finish 2 photos")).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    ...{ hasTouch: true, isMobile: true },
  });

  test("it is greyed where the browser notices no files", async ({ page }) => {
    await page.addInitScript(() =>
      Reflect.deleteProperty(window, "FileSystemObserver"),
    );
    await openFolder(page, [street]);
    await openOnPhone(page, "Library");
    await openDetails(page);
    await page.getByRole("tab", { name: "Finish a shoot" }).tap();
    await expect(watchSwitch(page)).toBeDisabled();
    await button(page, /Not in this browser/).tap();
    await expect(
      page
        .getByText("Only Chrome and Edge on a computer can.")
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
  });
});
