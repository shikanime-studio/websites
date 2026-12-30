import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  choose,
  colorsAt,
  enter,
  fixture,
  openFolder,
  photo,
  press,
  select,
  settled,
  slider,
  versions,
} from "./folder";

/** What was exported from a project, kept with the edits of that moment. */

const names = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

/** Exports go to a folder in the browser's own storage. */
const prepareExport = (page: Page) =>
  page.evaluate(() => {
    (window as any).showDirectoryPicker = async () => {
      const root = await navigator.storage.getDirectory();
      return root.getDirectoryHandle("out", { create: true });
    };
  });

/** The names of what was exported. */
const exported = (page: Page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("out", { create: true });
    const names: string[] = [];
    for await (const name of folder.keys()) names.push(name);
    return names.sort();
  });

/** Exports both photos, and says which release that is. */
async function exportBoth(page: Page, format: "JPEG" | "PNG" = "JPEG") {
  await enter(page, "Export");
  const tools = page.getByRole("group", { name: "Export tools" });
  await page.keyboard.press("ControlOrMeta+a");
  await choose(page, "Format", format);
  await tools.getByRole("button", { name: "Export 2 photos" }).click();
  await expect(tools.getByRole("status", { name: "Export result" })).toHaveText(
    "Saved 2 photos.",
  );
  const kept = tools.getByRole("status", { name: "Releases" });
  await expect(kept).toContainText("Kept as release");
  const said = await kept.textContent();
  // Only the photo on screen is edited after.
  await page.keyboard.press("Escape");
  await enter(page, "Color");
  await expect(tools).toHaveCount(0);
  return said;
}

const releases = (page: Page) =>
  page.getByRole("list", { name: "Releases" }).getByRole("listitem");
const opened = (page: Page, name = /^Release/) =>
  page.getByRole("dialog", { name });

/** What a note says, which is also there to be read out. */
const told = (page: Page, text: string | RegExp) =>
  page.getByRole("region", { name: "Notifications" }).getByText(text);

/** Whether each picture of a release is drawn. */
const isDrawn = (pictures: Locator) =>
  pictures.evaluateAll((images) =>
    images.map((image) => (image as HTMLImageElement).naturalWidth > 0),
  );

test.beforeEach(async ({ page }) => {
  await openFolder(page, names.map(fixture));
  await prepareExport(page);
});

test("each export with other edits is a release of its own", async ({
  page,
}) => {
  expect(await exportBoth(page)).toContain("release 1.");
  // The same photos again are no other release, in whatever format.
  expect(await exportBoth(page)).toContain("release 1.");
  expect(await exportBoth(page, "PNG")).toContain("release 1.");
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 4);
  expect(await exportBoth(page)).toContain("release 2.");

  await enter(page, "Library");
  await expect(releases(page)).toHaveCount(2);
  await expect(releases(page).nth(0)).toContainText("1 edited again");
  await expect(releases(page).nth(1)).toContainText("2 photos, JPEG, PNG");
  await expect(releases(page).nth(1)).not.toContainText("edited again");
});

test("a release is looked at, named, exported and taken back", async ({
  page,
}) => {
  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 5);
  const value = await slider(page, "Exposure").getAttribute("aria-valuenow");
  await settled(page, names[0]);
  const middle = [[0.5, 0.5]] as const;
  const before = await colorsAt(page, names[0], middle);
  await exportBoth(page);
  await press(page, "Exposure", "Home");
  const colors = () => colorsAt(page, names[0], middle);
  await expect.poll(colors).not.toEqual(before);

  await enter(page, "Library");
  await releases(page).getByRole("button", { name: "Open Release 1" }).click();
  const pictures = opened(page)
    .getByRole("list", { name: "Photos of the release" })
    .getByRole("img");
  await expect.poll(() => isDrawn(pictures)).toEqual([true, true]);

  await opened(page).getByRole("textbox", { name: "Name" }).fill("Proofs");
  await opened(page).getByRole("button", { name: "Save name" }).click();
  await expect(opened(page, /^Release 1: Proofs$/)).toBeVisible();

  const already = await exported(page);
  await opened(page).getByRole("button", { name: "Export again" }).click();
  await expect(told(page, "Saved 2 photos.")).toBeVisible();
  expect(await exported(page)).toHaveLength(already.length + 2);

  await opened(page)
    .getByRole("button", { name: "Take its edits back" })
    .click();
  // The other photo has the edits that it had.
  await expect(told(page, /has the edits of|have the edits of/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opened(page)).toHaveCount(0);
  await expect(releases(page)).toHaveCount(1);

  await enter(page, "Color");
  await expect(slider(page, "Exposure")).toHaveAttribute(
    ...(["aria-valuenow", value!] as const),
  );
  await expect.poll(colors).toEqual(before);
  await expect(versions(page).filter({ hasText: "Release 1" })).toHaveCount(1);
  expect(await exportBoth(page)).toContain("release 1.");
});

test("an export that waits says so, and moves only for who wants that", async ({
  page,
}) => {
  await exportBoth(page);
  await enter(page, "Library");
  await releases(page).getByRole("button", { name: "Open Release 1" }).click();
  // Nobody chooses a folder.
  await page.evaluate(() => {
    (window as any).showDirectoryPicker = () => new Promise(() => {});
  });
  await opened(page).getByRole("button", { name: "Export again" }).click();
  const ring = opened(page).locator(".astryx-spinner svg");
  await expect(ring).toBeVisible();
  const turning = () => ring.evaluate((it) => it.getAnimations().length);
  expect(await turning()).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(turning).toBe(1);
});

test("a release stays, also when its photos leave the project", async ({
  page,
}) => {
  await exportBoth(page);
  await page.reload();
  await expect(photo(page, names[0])).toBeVisible();
  await enter(page, "Library");
  await expect(releases(page)).toHaveCount(1);
  await select(page, names[0]);
  await page.getByRole("button", { name: "Remove from project" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Remove" })
    .click();
  await expect(page.getByRole("button", { name: /^Select / })).toHaveCount(1);
  await releases(page).getByRole("button", { name: "Open Release 1" }).click();
  await expect(opened(page).getByText("No longer in the project")).toHaveCount(
    1,
  );
  await expect(opened(page).getByText(names[0])).toBeVisible();
  await expect(
    opened(page).getByRole("button", { name: "Export again" }),
  ).toBeEnabled();
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("a release is opened and read", async ({ page }) => {
    const tab = (name: string) =>
      page
        .getByRole("navigation", { name: "Workspaces" })
        .getByRole("button", { name });
    await tab("Export").tap();
    const tools = page.getByRole("group", { name: "Export tools" });
    await page.keyboard.press("ControlOrMeta+a");
    await tools.getByRole("button", { name: "Export 2 photos" }).tap();
    await expect(tools.getByText(/Kept as release 1/)).toBeVisible();
    await tab("Library").tap();
    await page.getByRole("tab", { name: "Releases", exact: true }).tap();
    await releases(page).getByRole("button", { name: "Open Release 1" }).tap();
    const again = opened(page).getByRole("button", { name: "Export again" });
    await expect(again).toBeInViewport({ ratio: 1 });
    const save = opened(page).getByRole("button", { name: "Save name" });
    await expect(save).toBeInViewport({ ratio: 1 });
  });
});
