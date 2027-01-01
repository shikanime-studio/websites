import type { Page } from "@playwright/test";
import type { FolderFile } from "../testings/folder";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { button, listedPhoto, listedPhotos } from "../testings/controls";
import {
  colorsAt,
  enter,
  enterLibrary,
  fixture,
  openFolder,
  openPanel,
  select,
  settled,
  slider,
  versions,
} from "../testings/folder";

/** Sorting a shoot by what was found in its photos, and matching their colors. */

const street = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");
const two = fixture("two-people.jpg");

/** The same photo again, drawn by the browser through a filter. */
async function filtered(
  page: Page,
  { bytes }: FolderFile,
  name: string,
  filter: string,
): Promise<FolderFile> {
  const base64 = await page.evaluate(
    async ({ base64, filter }) => {
      const answer = await fetch(`data:image/jpeg;base64,${base64}`);
      const bitmap = await createImageBitmap(await answer.blob());
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [bitmap.width, bitmap.height];
      const context = canvas.getContext("2d")!;
      context.filter = filter;
      context.drawImage(bitmap, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.95).split(",")[1]!;
    },
    { base64: Buffer.from(bytes).toString("base64"), filter },
  );
  return { name, bytes: Buffer.from(base64, "base64") };
}

const chosen = async (page: Page, files: readonly FolderFile[]) => {
  const pressed = await Promise.all(
    files.map(({ name }) =>
      listedPhoto(page, name).getAttribute("aria-pressed"),
    ),
  );
  return files.filter((_, i) => pressed[i] === "true").map(({ name }) => name);
};

/** What is in the filter, which stays open while the photos are checked. */
const openFilter = async (page: Page) => {
  await enter(page, "Library");
  const open = page
    .getByRole("group", { name: "Filter and add" })
    .getByRole("button", { name: /^Filter/ });
  await open.click();
  const filter = page.getByRole("dialog", { name: "Filter" });
  await expect(filter).toBeVisible();
  return filter;
};

test("a shoot is sorted into its best photos and those that are spoiled", async ({
  page,
}) => {
  await page.goto("/");
  const again = await filtered(page, street, "_DSC0386.jpg", "brightness(0.9)");
  const blurred = await filtered(page, street, "_DSC0387.jpg", "blur(4px)");
  const files = [street, again, blurred, other, two];
  await openFolder(page, files);
  const filter = await openFilter(page);
  const key = (name: string) =>
    filter.getByRole("button", { name, exact: true });
  /** The photos that are left by one of what was found, and then by none. */
  const shownBy = async (found: string, names: readonly string[]) => {
    await key(found).click();
    await expect(listedPhotos(page)).toHaveCount(names.length);
    for (const name of names)
      await expect(listedPhoto(page, name)).toBeVisible();
    await key(found).click();
    await expect(listedPhotos(page)).toHaveCount(files.length);
  };

  await expect(key("Blurry")).toBeDisabled();
  await key("Check 5 photos").click();
  await expect(filter.getByText("All photos are checked.")).toBeVisible();

  await shownBy("Blurry", [blurred.name]);
  await expect(listedPhoto(page, blurred.name)).toHaveAccessibleDescription(
    "It may be blurry.",
  );
  await shownBy(
    "Similar",
    [street, again, blurred].map(({ name }) => name),
  );
  await key("Best").click();
  await expect(listedPhotos(page)).toHaveCount(3);
  await expect(listedPhoto(page, other.name)).toBeVisible();
  await expect(listedPhoto(page, two.name)).toBeVisible();
  await expect(listedPhoto(page, blurred.name)).toHaveCount(0);
  await key("Best").click();

  // The best of them come first, and get the most stars.
  await key("Choose 2 photos to edit").click();
  await expect.poll(async () => (await chosen(page, files)).length).toBe(2);
  const first = await chosen(page, files);
  await key("Give stars to 5 photos").click();
  await expect(listedPhoto(page, blurred.name)).toHaveAccessibleDescription(
    "1 star It may be blurry.",
  );
  for (const name of first) {
    await expect(listedPhoto(page, name)).toHaveAccessibleDescription(
      /^[45] stars/,
    );
  }
  await key("Take back the stars (5)").click();
  await expect(listedPhoto(page, blurred.name)).toHaveAccessibleDescription(
    "It may be blurry.",
  );

  // Nothing is looked at twice, and a photo says what was found in it.
  await page.reload();
  await expect(
    (await openFilter(page)).getByText("All photos are checked."),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await select(page, blurred.name);
  await openPanel(page, "Info");
  await expect(page.getByRole("group", { name: "This photo" })).toContainText(
    "2 other photos are nearly the same.",
  );
});

test("a photo that is there twice is found, whatever its name", async ({
  page,
}) => {
  const copy = { ...street, name: "_DSC0999.JPG" };
  await openFolder(page, [street, other, copy]);
  await openFilter(page);
  await button(page, "Check 3 photos").click();
  await button(page, "Copies").click();
  await expect(listedPhotos(page)).toHaveCount(1);
  await expect(listedPhoto(page, copy.name)).toBeVisible();
});

test("checking stops when asked to, and goes on from there", async ({
  page,
}) => {
  await openFolder(page, [street, other, two]);
  await openFilter(page);
  await button(page, "Check 3 photos").click();
  await button(page, "Stop checking").click();
  await button(page, /^Check \d/).click();
  await expect(page.getByText("All photos are checked.")).toBeVisible();
  await expect(button(page, "Best")).toBeEnabled();
});

test("a photo takes the light and colors of another, in a step of its own", async ({
  page,
}) => {
  await page.goto("/");
  const dark = await filtered(
    page,
    street,
    "_DSC0386.jpg",
    "brightness(0.7) sepia(0.3)",
  );
  await openFolder(page, [street, dark]);
  await enterLibrary(page, "Match colors");
  await expect(button(page, "Match the others")).toBeDisabled();
  await listedPhoto(page, dark.name).click({ modifiers: ["Shift"] });
  await button(page, "Match 1 other photo").click();
  await expect(page.getByRole("status", { name: "Match result" })).toHaveText(
    "Matched 1 photo",
  );

  const places = [0.2, 0.4, 0.6, 0.8].flatMap((x) =>
    [0.2, 0.5, 0.8].map((y) => [x, y] as const),
  );
  const colors = async (name: string) => {
    await settled(page, name);
    return colorsAt(page, name, places);
  };
  await enter(page, "Color");
  const wanted = await colors(street.name);
  await select(page, dark.name);
  await enter(page, "Color");
  await expect(versions(page).first()).toContainText("Match colors");
  // It is a step, which can be hidden, moved and taken away like any other.
  await expect(
    page
      .getByRole("list", { name: "Graph" })
      .getByRole("button", { name: "Match colors", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const matched = await colors(dark.name);
  await expect(slider(page, "Exposure")).not.toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  const apart = (a: typeof wanted, b: typeof wanted) =>
    a
      .flatMap((color, i) =>
        color.map((value, c) => Math.abs(value - b[i]![c]!)),
      )
      .reduce((sum, value) => sum + value, 0) /
    a.length /
    3;
  const left = apart(wanted, matched);
  await button(page, "Original").click();
  // Without them it is as far from the other as it was.
  await expect
    .poll(async () => apart(wanted, await colors(dark.name)))
    .toBeGreaterThan(left * 3);
});
