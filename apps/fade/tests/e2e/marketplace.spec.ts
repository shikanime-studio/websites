import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as fc from "fast-check";
import { plugins } from "../../src/lib/plugins/plugins";
import { toolLooks } from "../../src/lib/plugins/tool-looks";
import {
  backToPhotos,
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
} from "../testings/folder";
import { listedLooks, listedPlugins } from "../testings/listed";

/** Finding modules, adding them, and what is done with them after that. */

const camera = fixture("_DSC0385.JPG");
const { name } = camera;

/** Narrows the list, or no longer. */
const tag = (page: Page, label: string) =>
  page
    .getByRole("group", { name: "Tags" })
    .getByRole("button", { name: label, exact: true });
const rows = (page: Page) =>
  page.getByRole("list", { name: "Modules" }).getByRole("listitem");
const added = (page: Page) => rows(page).filter({ hasText: "Added by you" });
const listed = (page: Page, label: string) =>
  page
    .getByRole("list", { name: "Modules" })
    .getByRole("listitem", { name: label, exact: true });
/** The list with only what there is to add. */
const openMarket = (page: Page) => search(page, "look for more modules");

/** Other tests share modules meanwhile, which these would count as well. */
test.beforeEach(({ context }) =>
  context.route(/\/rpc\/?$/, (route) =>
    route.request().postData()?.includes("listMarket")
      ? route.abort()
      : route.fallback(),
  ),
);

/** Opens the page of a module, by a press on its name. */
async function openModule(page: Page, label: string) {
  await listed(page, label).getByRole("link", { name: label }).click();
  const opened = page.getByRole("article", { name: label, exact: true });
  await expect(opened).toBeVisible();
  return opened;
}

async function install(page: Page, label: string) {
  const entry = listed(page, label);
  await entry.getByRole("button", { name: `Add ${label}` }).click();
  // It stays where it was, with a switch in place of the button.
  await expect(
    entry.getByRole("switch", { name: label, exact: true }),
  ).toBeChecked({ timeout: 40000 });
  await expect(page.getByText("Adding…")).toBeHidden({ timeout: 40000 });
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

test("a module is found, added, used, switched off and deleted", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await openMarket(page);
  await expect(rows(page)).toHaveCount(listedPlugins.length);
  await page
    .getByRole("textbox", { name: "Search the modules" })
    .fill("SQUARE pixels");
  await expect(rows(page)).toHaveCount(1);
  // The address has both, so a refresh changes nothing.
  await expect(page).toHaveURL(/find=SQUARE/);
  await page.reload();
  await expect(rows(page)).toHaveCount(1);
  await expect(tag(page, "To add")).toHaveAttribute("aria-pressed", "true");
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
  await page.getByRole("switch", { name: "Pixelate", exact: true }).click();
  await leavePlugins(page);
  await expect.poll(() => picture(page, name)).toBe(original);

  await openPlugins(page);
  const opened = await openModule(page, "Pixelate");
  await expect(opened).toContainText("By Shikanime Studio");
  await expect(opened.getByRole("switch")).not.toBeChecked();
  await opened.getByRole("button", { name: "Delete Pixelate" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete Pixelate" })
    .click();
  // Added again right there, it is on, and the photo has it as before.
  await opened.getByRole("button", { name: "Add Pixelate" }).click();
  await expect(opened.getByRole("switch")).toBeChecked({ timeout: 40000 });
  await backToPhotos(page).click();
  await expect.poll(() => picture(page, name)).toBe(large);
});

test("tags narrow the list, and lead nowhere empty", async ({ page }) => {
  await page.goto("/modules");
  await expect(rows(page).first()).toBeVisible();
  const every = await rows(page).count();
  const pressed = page
    .getByRole("group", { name: "Tags" })
    .locator("[aria-pressed=true]");
  let before = every;
  for (const label of ["Color", "Film", "Preset"]) {
    await tag(page, label).click();
    await expect(tag(page, label)).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => rows(page).count()).toBeLessThan(before);
    before = await rows(page).count();
    expect(before).toBeGreaterThan(0);
    for (const row of await rows(page).all()) {
      await expect(row).toContainText(label);
    }
  }
  await expect(tag(page, "Assistant")).toBeDisabled();

  // The way up from a module keeps them, and so does a reload.
  const label = (await rows(page).first().getByRole("link").textContent())!;
  await openModule(page, label);
  await page.reload();
  await expect(page.getByRole("article", { name: label })).toBeVisible();
  const way = page.getByRole("navigation", { name: "Where this page is" });
  await way.getByRole("link", { name: "Modules" }).click();
  await expect(rows(page)).toHaveCount(before);
  await expect(pressed).toHaveCount(3);
  for (const label of ["Color", "Film", "Preset"]) {
    await tag(page, label).click();
  }
  await expect(rows(page)).toHaveCount(every);
});

test("what Fade comes with is switched off in the list or on its page", async ({
  page,
}) => {
  await page.goto("/modules");
  const grain = page.getByRole("switch", { name: "Grain", exact: true });
  await tag(page, "Film").click();
  await grain.click();
  await expect(grain).not.toBeChecked();
  await tag(page, "Off").click();
  await expect(rows(page)).toHaveCount(1);
  // Switched on, it does not jump away under the pointer.
  await grain.click();
  await expect(grain).toBeChecked();
  await expect(rows(page)).toHaveCount(1);
  const opened = await openModule(page, "Grain");
  await opened.getByRole("switch").click();
  await page.reload();
  await expect(grain).not.toBeChecked();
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

/** Those that Fade comes with and shows on a photo without people. */
const shownTools = plugins.filter(({ id }) => toolLooks[id]?.shown);

/** By turns, so that no test takes too long. */
const Turns = 4;
const everyModule = [
  ...listedLooks.map((one) => ({ ...one, label: one.name })),
  ...shownTools,
];

for (let turn = 0; turn < Turns; turn++) {
  test(`modules show what they do to the open photo, part ${turn + 1}`, async ({
    page,
  }) => {
    test.slow();
    await openFolder(page, [camera]);
    await settled(page, name);
    const befores = new Set<string>();
    const afters = new Set<string>();
    const some = everyModule.filter((_, i) => i % Turns === turn);
    await openPlugins(page);
    for (const { label } of some) {
      const opened = await openModule(page, label);
      await expect(
        opened.getByText("Trying it on your photo. Nothing is saved."),
      ).toBeVisible();
      // A canvas is there a moment before its picture.
      await expect
        .poll(async () => new Set(await canvases(opened)).size)
        .toBe(2);
      const [after, before] = await canvases(opened);
      afters.add(after!);
      befores.add(before!);
      await page
        .getByRole("navigation", { name: "Where this page is" })
        .getByRole("link", { name: "Modules" })
        .click();
    }
    expect(befores.size).toBe(1);
    expect(afters.size).toBe(some.length);
    expect([...afters].filter((one) => befores.has(one))).toEqual([]);
  });
}

test("the list shows modules before and after, and leads to their pages", async ({
  page,
}) => {
  test.slow();
  await openFolder(page, [camera]);
  await settled(page, name);
  await openPlugins(page);
  const tab = page
    .getByRole("banner")
    .getByRole("link", { name: "Modules", exact: true });
  await expect(tab).toHaveAttribute("aria-current", "page");
  await expect(page.getByText(`Shown on ${name}`)).toBeVisible();
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...everyModule),
      fc.double({ min: 0.1, max: 0.9, noNaN: true }),
      async ({ label }, to) => {
        const card = listed(page, label);
        await card.scrollIntoViewIfNeeded();
        const line = card.getByRole("slider");
        await expect
          .poll(async () => new Set(await canvases(card)).size)
          .toBe(2);
        const box = (await line.boundingBox())!;
        const y = box.y + box.height / 2;
        // Dragged, only the line moves.
        await page.mouse.move(box.x + box.width / 2, y);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * to, y, { steps: 5 });
        await page.mouse.move(box.x + box.width * to + 5, y);
        await page.mouse.move(box.x + box.width * to, y);
        await page.mouse.up();
        await expect
          .poll(async () => Number(await line.inputValue()))
          .toBeCloseTo(to, 1);
        await expect(tab).toBeVisible();
        await expect(page).toHaveURL(/\/modules(\?|$)/);
        // Pressed, it opens the module, like the rest of its card.
        await page.mouse.click(box.x + box.width * to, y);
        const opened = page.getByRole("article", { name: label, exact: true });
        await expect(opened).toBeVisible();
        await page.goBack();
        await expect(card).toBeVisible();
      },
    ),
    { numRuns: 4, endOnFailure: true },
  );
  await backToPhotos(page).click();
  await expect(photo(page, name)).toBeVisible();
});

const [preset, effect] = [true, false].map((isPreset) =>
  listedLooks.find((one) => one.isPreset === isPreset)!,
);
for (const { label, id, slider: moved, isNew } of [
  { ...preset!, label: preset!.name, slider: "Strength", isNew: true },
  { ...effect!, label: effect!.name, slider: "Strength", isNew: true },
  { id: "grain", label: "Grain", slider: "Grain", isNew: false },
]) {
  test(`${label} is tried on its page, and the photo stays`, async ({
    page,
  }) => {
    await openFolder(page, [camera]);
    const original = await settled(page, name);
    await openPlugins(page);
    const opened = await openModule(page, label);
    await expect(page).toHaveURL(new RegExp(`/modules/${id}`));
    await expect(
      opened.getByRole("img", { name: `The photo with ${label}` }),
    ).toBeVisible();
    // A canvas is there a moment before its picture.
    await expect.poll(async () => new Set(await canvases(opened)).size).toBe(2);
    const [, before] = await canvases(opened);

    await opened
      .getByRole("slider", { name: moved, exact: true })
      .press("Home");
    // Without any of it, that is the photo again.
    await expect.poll(async () => (await canvases(opened))[0]).toBe(before);
    const line = opened.getByRole("slider", {
      name: "How much of the photo is before",
    });
    const box = (await line.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2);
    await expect
      .poll(async () => Number(await line.inputValue()))
      .toBeGreaterThan(0.7);
    if (isNew) {
      await opened.getByRole("button", { name: `Add ${label}` }).click();
      await expect(opened.getByRole("switch")).toBeChecked({ timeout: 40000 });
    }
    await backToPhotos(page).click();
    expect(await settled(page, name)).toBe(original);
  });
}

test("a preset is added to the presets, used, and deleted", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await openMarket(page);
  await tag(page, "Preset").click();
  const presets = listedPlugins.filter(({ isPreset }) => isPreset);
  await expect(rows(page)).toHaveCount(presets.length);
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

  // Switched off, it is not offered, and the photo keeps it.
  await openPlugins(page);
  await page.getByRole("switch", { name: label, exact: true }).click();
  await leavePlugins(page);
  const offered = page
    .getByRole("list", { name: "Presets" })
    .getByRole("button", { name: label, exact: true });
  await expect(offered).toHaveCount(0);
  expect(await settled(page, name)).toBe(given);

  await openPlugins(page);
  await openModule(page, label);
  await page.getByRole("button", { name: `Delete ${label}` }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: `Delete ${label}` })
    .click();
  await expect(
    page.getByRole("button", { name: `Add ${label}` }),
  ).toBeVisible();
  await backToPhotos(page).click();
  // The photo keeps it.
  expect(await settled(page, name)).toBe(given);
});

test("without a photo they are shown on a sample", async ({ page }) => {
  const { name: label, id } = listedLooks[0]!;
  await page.goto(`/modules/${id}`);
  const opened = page.getByRole("article", { name: label });
  await expect(opened.getByText("Trying it on a sample.")).toBeVisible();
  await expect(
    opened.getByRole("img", { name: `The photo with ${label}` }),
  ).toBeVisible();
  await page.goto("/modules/nothing");
  await expect(
    page.getByText("There is no module here by this name."),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Where this page is" })
    .getByRole("link", { name: "Modules" })
    .click();
  await expect(listed(page, label)).toBeVisible();
});

test("every effect and preset there is can be added, and changes nothing at first", async ({
  page,
}) => {
  test.slow();
  await openFolder(page, [camera]);
  const original = await settled(page, name);
  await openMarket(page);
  for (const { name: label } of listedLooks) await install(page, label);
  await expect(page.getByRole("button", { name: "again" })).toHaveCount(0);
  await leavePlugins(page);
  expect(await settled(page, name)).toBe(original);
});

test("an update comes at a click, and asks before it replaces changes", async ({
  page,
}) => {
  await openFolder(page, [camera]);
  await openMarket(page);
  await install(page, "Swirl");
  const update = page.getByRole("button", { name: "Update Swirl" });
  await expect(tag(page, "Update")).toBeDisabled();
  await openModule(page, "Swirl");
  await expect(update).toHaveCount(0);

  // As if it had been added before the marketplace got another version.
  await change(page, 'label: "Turn"', 'label: "Old turn"', true);
  await change(page, 'label: "Turn"', 'label: "Old turn"', false);
  await page.reload();
  await update.click();
  await expect(update).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("article")).toContainText("By Shikanime Studio");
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
  await backToPhotos(page).click();
  await enter(page, "Effects");
  await expect(slider(page, "Turn")).toBeVisible();
});

/** What the page of a phone has under the thumb. */
const underThumb = (page: Page) =>
  page.getByRole("navigation", { name: "Fade on a phone" });

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });

  test("the modules are behind the name of the app", async ({ page }) => {
    await page.goto("/");
    await expect(underThumb(page)).toBeVisible();
    const modules = page
      .getByRole("banner")
      .getByRole("link", { name: /^Modules/ });
    await expect(async () => {
      await page.getByRole("button", { name: /: change app$/ }).tap();
      await modules.tap({ timeout: 2000 });
      await expect(page).toHaveURL(/\/modules/, { timeout: 2000 });
    }).toPass();
    await expect(
      page.getByRole("heading", { level: 1, name: "Modules" }),
    ).toBeVisible();
    await expect(
      underThumb(page).getByRole("link", { name: "Modules" }),
    ).toHaveCount(0);

    const card = rows(page).filter({ has: page.getByRole("slider") });
    await expect
      .poll(async () => new Set(await canvases(card.first())).size)
      .toBe(2);
    const label = (await card.first().getByRole("link").textContent())!;
    await card.first().getByRole("slider").tap();
    await expect(page.getByRole("article", { name: label })).toBeVisible();
  });

  for (const show of ["", "?tags=%5B%22new%22%5D", "/swirl", "/face"]) {
    test(`/modules${show} fits`, async ({ page }) => {
      await page.goto(`/modules${show}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBe(320);
    });
  }
});
