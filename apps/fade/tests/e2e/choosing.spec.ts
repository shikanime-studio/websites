import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { listedPhotos } from "../testings/controls";
import {
  fixture,
  openPhoto,
  pageTab,
  photo,
  sourceItem,
  startProject,
  tick,
  withChosen,
} from "../testings/folder";

/** Browsers that cannot open a folder, as on an iPhone. */

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const path = (name: string) =>
  new URL(`./fixtures/${name}`, import.meta.url).pathname;

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
});

async function choose(page: Page, key: Locator, names: readonly string[]) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 30_000 }),
    key.click(),
  ]);
  await chooser.setFiles(names.map(path));
}

/** Add photos in Library, where a phone lists them, and look at the new one. */
async function add(page: Page, names: readonly string[]) {
  await pageTab(page, "Photos").click();
  await page.getByRole("button", { name: "Add photos" }).click();
  await choose(
    page,
    page.getByRole("button", { name: "Choose photos" }),
    names,
  );
  await expect(listedPhotos(page)).toHaveCount(2);
  await openPhoto(page);
}

/** A new dev server may reload the page in the middle of the first load. */
async function start(page: Page, names: readonly string[]) {
  await expect(async () => {
    await page.goto("/?new=true");
    await choose(page, await sourceItem(page, "Photos"), names);
    await startProject(page);
    await expect(photo(page, names[0]!)).toBeVisible();
  }).toPass({ timeout: 120_000 });
}

test("chosen photos open, and are there after a refresh", async ({ page }) => {
  await start(page, [first]);
  await add(page, [second]);
  await expect(photo(page, second)).toBeVisible();

  await page.reload();
  await expect(photo(page, second)).toBeVisible();
  await pageTab(page, "Photos").click();
  await expect(listedPhotos(page)).toHaveCount(2);
});

test("photos open while the browser still asks to keep them", async ({
  page,
}) => {
  // Firefox waits for the user here, who may never answer.
  await page.addInitScript(() => {
    StorageManager.prototype.persist = () => new Promise(() => {});
  });
  await start(page, [first]);
  await expect(listedPhotos(page)).toHaveCount(1);
});

test("a photo chosen twice is there twice", async ({ page }) => {
  await start(page, [first]);
  await add(page, [first]);
  await expect(photo(page, "_DSC0385 (2).JPG")).toBeVisible();
  expect(fixture(first).bytes.length).toBe(
    await page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const folder = await root.getDirectoryHandle("photos");
      const copy = await folder.getFileHandle("_DSC0385 (2).JPG");
      return (await copy.getFile()).size;
    }),
  );
});

test("a copy is removed only after a question", async ({ page }) => {
  await start(page, [first, second]);
  await pageTab(page, "Photos").click();
  await expect(listedPhotos(page)).toHaveCount(2);
  await tick(page, first);
  await withChosen(page, /^Remove/);
  const question = page.getByRole("alertdialog");
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(question).toBeHidden();
  await expect(listedPhotos(page)).toHaveCount(2);

  await withChosen(page, /^Remove/);
  await question.getByRole("button", { name: "Remove" }).click();
  await expect(listedPhotos(page)).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: `Select ${second}` }),
  ).toHaveAttribute("aria-current", "true");
});
