import type { Page } from "@playwright/test";
import type { FolderFile } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { button, listedPhoto, listedPhotos } from "../testings/controls";
import {
  enter,
  enterLibrary,
  fixture,
  openDetails,
  openFolder,
  openOnPhone,
  openPhoto,
  photo,
  press,
  saveIn,
  select,
  slider,
} from "../testings/folder";

/** Photos that another program saves in the folder of a project that is open. */

const street = fixture("_DSC0385.JPG");
const { bytes } = fixture("_DSC0455.JPG");
const named = (name: string): FolderFile => ({ name, bytes });

const watchSwitch = (page: Page) =>
  page.getByRole("switch", { name: "Watch for new photos" });
const news = (page: Page) => page.getByRole("status", { name: "New photos" });

const valueOf = async (page: Page, name: string) =>
  (await slider(page, name).getAttribute("aria-valuenow")) ?? "";

test("photos that are saved in the folder come in, edited like the one before", async ({
  page,
}) => {
  await openFolder(page, [street]);
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 5);
  const exposure = await valueOf(page, "Exposure");
  await enterLibrary(page, "Project");
  await watchSwitch(page).click();
  await expect(news(page)).toHaveText(
    "New photos in the folder come in by themselves.",
  );
  await saveIn(page, "shoot", named("a.jpg"));
  await expect(news(page)).toHaveText("1 new photo came in");
  await expect(listedPhoto(page, "a.jpg")).toBeVisible();

  // It is the one on screen now. What is done to it goes on with the next.
  await openPhoto(page, "a.jpg");
  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    exposure,
  );
  await press(page, "Contrast", "ArrowRight", 5);
  const contrast = await valueOf(page, "Contrast");
  await saveIn(page, "shoot", named("list.txt"));
  await saveIn(page, "shoot", named("b.jpg"));
  await expect(photo(page, "b.jpg")).toBeVisible();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    exposure,
  );
  await expect(slider(page, "Contrast")).toHaveAttribute(
    "aria-valuenow",
    contrast,
  );
  await select(page, street.name);
  await expect(slider(page, "Contrast")).not.toHaveAttribute(
    "aria-valuenow",
    contrast,
  );
});

test("what Fade exports there is no new photo, and nothing comes once it is off", async ({
  page,
}) => {
  await openFolder(page, [street]);
  await page.evaluate(() => {
    Object.assign(window, {
      showSaveFilePicker: async () => {
        const root = await navigator.storage.getDirectory();
        const folder = await root.getDirectoryHandle("shoot");
        return folder.getFileHandle("exported.jpg", { create: true });
      },
    });
  });
  await enterLibrary(page, "Project");
  await watchSwitch(page).click();
  await enter(page, "Export");
  await button(page, "This device").click();
  await expect(page.getByRole("status", { name: "Export result" })).toHaveText(
    "Saved 1 photo.",
    { timeout: 120_000 },
  );
  await enterLibrary(page, "Project");
  await saveIn(page, "shoot", named("a.jpg"));
  await expect(news(page)).toHaveText("1 new photo came in");
  await watchSwitch(page).click();
  await expect(news(page)).toHaveText("");
  await saveIn(page, "shoot", named("b.jpg"));
  await page.waitForTimeout(3000);
  await expect(listedPhotos(page)).toHaveCount(2);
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
    await page.getByRole("tab", { name: "Project" }).tap();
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
