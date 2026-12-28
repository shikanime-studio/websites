import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  enter,
  fixture,
  leavePlugins,
  openFolder,
  openPlugins,
  photo,
  picture,
  press,
  search,
  settled,
  slider,
} from "./folder";
import { listedEffects } from "./listed";

/** Finding plugins, adding them, and what is done with them after that. */

const camera = fixture("_DSC0385.JPG");
const { name } = camera;

const tab = (page: Page, label: string) =>
  page.getByRole("radio", { name: label, exact: true });
const added = (page: Page) =>
  page.getByRole("list", { name: "Added by you" }).getByRole("listitem");
const listed = (page: Page, label: string) =>
  page
    .getByRole("list", { name: "Marketplace" })
    .getByRole("listitem", { name: label, exact: true });

async function install(page: Page, label: string) {
  const entry = listed(page, label);
  await entry.getByRole("button", { name: `Add ${label}` }).click();
  await expect(entry.getByRole("button", { name: "Added" })).toBeDisabled();
  await expect(entry.getByText("Adding…")).toBeHidden({ timeout: 40000 });
}

/** What the browser keeps of the effects, changed as if time had passed. */
const change = (page: Page, from: string, to: string, isOrigin: boolean) =>
  page.evaluate(
    ([from, to, isOrigin]) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("fade-effects");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const work = database.transaction("effects", "readwrite");
          const cursor = work.objectStore("effects").openCursor();
          cursor.onsuccess = () => {
            const found = cursor.result;
            if (!found) return;
            const { value } = found;
            const owner = isOrigin ? value.origin : value;
            owner.source = owner.source.replace(from, to);
            found.update(value);
            found.continue();
          };
          work.oncomplete = () => {
            database.close();
            resolve();
          };
          work.onerror = () => reject(work.error);
        };
      }),
    [from, to, isOrigin] as const,
  );

test("a plugin is found, added, used, switched off and deleted", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await search(page, "marketplace");
  await page
    .getByRole("textbox", { name: "Search the marketplace" })
    .fill("SQUARE pixels");
  await expect(
    page.getByRole("list", { name: "Marketplace" }).getByRole("listitem"),
  ).toHaveCount(1);
  await install(page, "Pixelate");

  await leavePlugins(page);
  await enter(page, "Effects");
  expect(await settled(page, name)).toBe(original);
  await press(page, "Pixel size", "End");
  await expect.poll(() => picture(page, name)).not.toBe(original);
  const large = await settled(page, name);
  await page.reload();
  await expect(photo(page, name)).toBeVisible();
  await expect.poll(() => picture(page, name)).toBe(large);

  await openPlugins(page);
  await expect(added(page)).toHaveCount(1);
  await expect(added(page)).toContainText("By Shikanime Studio");
  await page.getByRole("switch", { name: "Pixelate", exact: true }).click();
  await leavePlugins(page);
  await expect.poll(() => picture(page, name)).toBe(original);

  await openPlugins(page);
  await page.getByRole("button", { name: "Delete Pixelate" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete Pixelate" })
    .click();
  await expect(added(page)).toHaveCount(0);
  // Added again, it is on, and the photo has it with its settings.
  await tab(page, "Marketplace").click();
  await install(page, "Pixelate");
  await leavePlugins(page);
  await expect.poll(() => picture(page, name)).toBe(large);
});

test("every plugin there is draws, and changes nothing at first", async ({
  page,
}) => {
  test.slow();
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await search(page, "marketplace");
  for (const { name: label } of listedEffects) await install(page, label);
  await expect(page.getByRole("button", { name: "again" })).toHaveCount(0);
  await leavePlugins(page);
  expect(await settled(page, name)).toBe(original);
});

test("an update comes at a click, and asks before it replaces changes", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await search(page, "marketplace");
  await install(page, "Swirl");
  const update = page.getByRole("button", { name: "Update Swirl" });
  await tab(page, "Installed").click();
  await expect(added(page)).toHaveCount(1);
  await expect(update).toHaveCount(0);

  // As if it had been added before the marketplace got another version.
  await change(page, 'label: "Turn"', 'label: "Old turn"', true);
  await change(page, 'label: "Turn"', 'label: "Old turn"', false);
  await page.reload();
  await update.click();
  await expect(update).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(added(page)).toContainText("By Shikanime Studio");
  await expect(page.getByText("you changed its code")).toHaveCount(0);

  await change(page, 'label: "Turn"', 'label: "Old turn"', true);
  await change(page, 'label: "Turn"', 'label: "My turn"', false);
  await page.reload();
  await expect(page.getByText("you changed its code")).toBeVisible();
  await update.click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Update Swirl" })
    .click();
  await expect(update).toHaveCount(0);
  await expect(page.getByText("you changed its code")).toHaveCount(0);
  await expect(page.getByText("Adding…")).toBeHidden({ timeout: 40000 });
  await leavePlugins(page);
  await enter(page, "Effects");
  await expect(slider(page, "Turn")).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  for (const show of ["installed", "marketplace"]) {
    test(`what is ${show} fits`, async ({ page }) => {
      await page.goto(`/plugins?show=${show}`);
      await expect(
        page.getByRole("heading", { name: "Plugins" }),
      ).toBeVisible();
      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBe(320);
    });
  }
});
