import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { createProject, fixture, photo } from "./folder";

/** Browsers that cannot open a folder, as on an iPhone. */

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const path = (name: string) =>
  new URL(`./fixtures/${name}`, import.meta.url).pathname;

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
});

async function choose(page: Page, button: string, names: readonly string[]) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 10_000 }),
    page.getByRole("button", { name: button }).click(),
  ]);
  await chooser.setFiles(names.map(path));
}

const listed = (page: Page) => page.getByRole("button", { name: /^Select / });

async function openProjectTool(page: Page) {
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("tab", { name: "Project" }).click();
}

/** Add photos in Library, where a phone lists them, and look at the new one. */
async function add(page: Page, names: readonly string[]) {
  await openProjectTool(page);
  await choose(page, "Choose photos", names);
  await expect(listed(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Color", exact: true }).click();
}

/** A new dev server may reload the page in the middle of the first load. */
async function start(page: Page, names: readonly string[]) {
  await expect(async () => {
    await page.goto("/projects?new=true");
    await choose(page, "Choose photos", names);
    await createProject(page, "Figures");
    await expect(photo(page, names[0]!)).toBeVisible({ timeout: 20_000 });
  }).toPass({ timeout: 60_000 });
}

test("chosen photos open, and are there after a refresh", async ({ page }) => {
  await start(page, [first]);
  await add(page, [second]);
  await expect(photo(page, second)).toBeVisible({ timeout: 20_000 });

  await page.reload();
  await expect(photo(page, second)).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(listed(page)).toHaveCount(2);
});

test("photos open while the browser still asks to keep them", async ({
  page,
}) => {
  // Firefox waits for the user here, who may never answer.
  await page.addInitScript(() => {
    StorageManager.prototype.persist = () => new Promise(() => {});
  });
  await start(page, [first]);
  await expect(listed(page)).toHaveCount(1);
});

test("a photo chosen twice is there twice", async ({ page }) => {
  await start(page, [first]);
  await add(page, [first]);
  await expect(photo(page, "_DSC0385 (2).JPG")).toBeVisible({
    timeout: 20_000,
  });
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
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expect(listed(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Remove from project" }).click();
  const question = page.getByRole("alertdialog");
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(question).toBeHidden();
  await expect(listed(page)).toHaveCount(2);

  await page.getByRole("button", { name: "Remove from project" }).click();
  await question.getByRole("button", { name: "Remove" }).click();
  await expect(listed(page)).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: `Select ${second}` }),
  ).toHaveAttribute("aria-current", "true");
});
