import type { Locator, Page } from "@playwright/test";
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
import { listedPlugins } from "./listed";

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

/** The two canvases of a picture: the photo with a plugin, and without. */
const canvases = (within: Locator) =>
  within
    .locator("canvas")
    .evaluateAll((all) =>
      all.flatMap((canvas) =>
        canvas instanceof HTMLCanvasElement ? [canvas.toDataURL()] : [],
      ),
    );

test("each plugin is shown on the open photo, before anyone adds it", async ({
  page,
}) => {
  test.slow();
  await openFolder(page, [camera]);
  await settled(page, name);
  await search(page, "marketplace");
  await expect(
    page.getByText(`Shown on ${name}, the photo you have open.`),
  ).toBeVisible();
  const befores = new Set<string>();
  const afters = new Set<string>();
  for (const { name: label } of listedPlugins) {
    const card = listed(page, label);
    await expect(
      card.getByRole("img", { name: `The photo with ${label}` }),
    ).toBeVisible();
    // A canvas is there a moment before its picture.
    await expect.poll(async () => new Set(await canvases(card)).size).toBe(2);
    const [after, before] = await canvases(card);
    afters.add(after!);
    befores.add(before!);
  }
  expect(befores.size).toBe(1);
  expect(afters.size).toBe(listedPlugins.length);
  expect([...afters].filter((one) => befores.has(one))).toEqual([]);
  // Trying them adds nothing.
  await tab(page, "Installed").click();
  await expect(page.getByText("Nothing yet.")).toBeVisible();
});

for (const isPreset of [true, false]) {
  const { name: label, id } = listedPlugins.find(
    (one) => one.isPreset === isPreset,
  )!;
  test(`${label} is tried with its sliders, and only then added`, async ({
    page,
  }) => {
    await openFolder(page, [camera]);
    const original = await settled(page, name);
    await search(page, "marketplace");
    await listed(page, label)
      .getByRole("button", { name: `Try ${label}` })
      .click();
    await expect(page).toHaveURL(new RegExp(`plugin=${id}`));
    const tried = page.getByRole("article", { name: label });
    await expect(
      tried.getByRole("img", { name: `The photo with ${label}` }),
    ).toBeVisible();
    // A canvas is there a moment before its picture.
    await expect.poll(async () => new Set(await canvases(tried)).size).toBe(2);
    const [, before] = await canvases(tried);

    const strength = tried.getByRole("slider", { name: "Strength" });
    await strength.press("Home");
    // Without any of it, that is the photo again.
    await expect.poll(async () => (await canvases(tried))[0]).toBe(before);
    await tried
      .getByRole("slider", { name: "How much of the photo is before" })
      .fill("1");
    await tried.getByRole("button", { name: `Add ${label}` }).click();
    await expect(tried.getByRole("button", { name: "Added" })).toBeDisabled();
    await expect(tried.getByText("Adding…")).toBeHidden({ timeout: 40000 });
    await tab(page, "Installed").click();
    await expect(added(page)).toHaveCount(1);
    await expect(added(page)).toContainText(label);
    await leavePlugins(page);
    expect(await settled(page, name)).toBe(original);
  });
}

test("a preset is added to the presets, used, and deleted", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await search(page, "marketplace");
  await tab(page, "Presets").click();
  const presets = listedPlugins.filter(({ isPreset }) => isPreset);
  await expect(
    page.getByRole("list", { name: "Marketplace" }).getByRole("listitem"),
  ).toHaveCount(presets.length);
  const label = presets[0]!.name;
  await install(page, label);
  await leavePlugins(page);
  await page.getByRole("tab", { name: "Presets", exact: true }).click();
  await page
    .getByRole("list", { name: "Presets" })
    .getByRole("button", { name: label, exact: true })
    .click();
  await expect.poll(() => picture(page, name)).not.toBe(original);
  const given = await settled(page, name);

  await openPlugins(page);
  await page.getByRole("button", { name: `Delete ${label}` }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: `Delete ${label}` })
    .click();
  await expect(added(page)).toHaveCount(0);
  await leavePlugins(page);
  // The photo keeps it.
  expect(await settled(page, name)).toBe(given);
});

test("without a photo they are shown on a sample", async ({ page }) => {
  await page.goto("/plugins?show=marketplace");
  await expect(page.getByText("Shown on a sample.")).toBeVisible();
  const { name: label } = listedPlugins[0]!;
  await expect(
    listed(page, label).getByRole("img", { name: `The photo with ${label}` }),
  ).toBeVisible();
  await page.goto("/plugins?show=marketplace&plugin=nothing");
  await expect(
    page.getByText("This plugin is not in the marketplace."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to the marketplace" }).click();
  await expect(listed(page, label)).toBeVisible();
});

test("every plugin there is can be added, and changes nothing at first", async ({
  page,
}) => {
  test.slow();
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await search(page, "marketplace");
  for (const { name: label } of listedPlugins) await install(page, label);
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

  for (const show of ["installed", "marketplace", "marketplace&plugin=swirl"]) {
    test(`what ${show} shows fits`, async ({ page }) => {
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
