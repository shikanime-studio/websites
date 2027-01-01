import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";

/** Working in Fade, for stories that begin or end in another app. */

const fade = developmentSite("fade");

/** A photo that Fade's own tests use too. */
export const picture = "_DSC0385.JPG";
export const pathOfPicture = new URL(
  `../../../fade/tests/e2e/fixtures/${picture}`,
  import.meta.url,
).pathname;

/** All photos of the project that is open. */
export const toAllPhotos = (page: Page) =>
  page
    .getByRole("banner")
    .getByRole("link", { name: "Photos", exact: true })
    .click();

/** The photo, opened among all of them. */
export const openPicture = (page: Page) =>
  page
    .getByRole("button", { name: `Select ${picture}` })
    .click({ timeout: 20_000 });

/** The panel that starts folded beside the tools. */
export const openExport = (page: Page) =>
  page.getByRole("button", { name: "Show Export", exact: true }).click();

/** As on a phone, where single photos are chosen. Before the first page. */
export const withoutFolders = (page: Page) =>
  page.context().addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });

async function choosePicture(page: Page) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 30_000 }),
    page.getByRole("button", { name: "Choose photos" }).click(),
  ]);
  await chooser.setFiles(pathOfPicture);
}

async function nameProject(page: Page, title: string) {
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill(title, { timeout: 10_000 });
  await page
    .getByRole("button", { name: "Create project" })
    .click({ timeout: 10_000 });
}

/** Opens a project from the page of all of them. */
export const openProject = (page: Page, title: string) =>
  page
    .getByRole("button", { name: `Open ${title}`, exact: true })
    .first()
    .click({ timeout: 20_000 });

/** Makes a project with the photo, and opens it to edit. */
export const startProject = (page: Page, title: string) =>
  expect(async () => {
    await page.goto(`${fade}/?new=true`);
    await choosePicture(page);
    await nameProject(page, title);
    await openProject(page, title);
    await openPicture(page);
    await expect(page.locator(`canvas[aria-label="${picture}"]`)).toBeVisible({
      timeout: 60_000,
    });
  }).toPass({ timeout: 240_000 });
