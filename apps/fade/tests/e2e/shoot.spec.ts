import type { Page } from "@playwright/test";
import type { FolderFile } from "./folder";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  enter,
  enterLibrary,
  fixture,
  openFolder,
  select,
  settled,
  slider,
  versions,
} from "./folder";

/** Sorting a shoot by what was found in its photos, and matching their colors. */

const street = fixture("_DSC0385.JPG");
const other = fixture("_DSC0455.JPG");
const two = fixture("two-people.jpg");

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const inFilmstrip = (page: Page, name: string) =>
  button(page, `Select ${name}`);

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
      inFilmstrip(page, name).getAttribute("aria-pressed"),
    ),
  );
  return files.filter((_, i) => pressed[i] === "true").map(({ name }) => name);
};

test("a shoot is sorted into its best photos and those that are spoiled", async ({
  page,
}) => {
  await page.goto("/");
  const again = await filtered(page, street, "_DSC0386.jpg", "brightness(0.9)");
  const blurred = await filtered(page, street, "_DSC0387.jpg", "blur(4px)");
  const files = [street, again, blurred, other, two];
  await openFolder(page, files);
  await enterLibrary(page, "Sort");

  await button(page, "Check 5 photos").click();
  await expect(page.getByText("All photos are checked.")).toBeVisible();

  await button(page, "Blurry (1)").click();
  await expect(inFilmstrip(page, blurred.name)).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(inFilmstrip(page, blurred.name)).toHaveAccessibleDescription(
    "It may be blurry.",
  );
  await expect(page.getByRole("group", { name: "This photo" })).toContainText(
    "2 other photos are nearly the same.",
  );
  // Their eyes are open.
  await expect(button(page, "Eyes closed (0)")).toBeDisabled();

  await button(page, "Similar (3, in 1 set)").click();
  await expect
    .poll(() => chosen(page, files))
    .toEqual([street, again, blurred].map(({ name }) => name));
  await button(page, "Best (3)").click();
  await expect.poll(async () => (await chosen(page, files)).length).toBe(3);
  const best = await chosen(page, files);
  expect(best).toContain(other.name);
  expect(best).toContain(two.name);
  expect(best).not.toContain(blurred.name);

  // The best of them come first, and get the most stars.
  const suggestions = page.getByRole("group", { name: "Suggestions" });
  await suggestions
    .getByRole("button", { name: "Choose 2 photos to edit" })
    .click();
  await expect.poll(async () => (await chosen(page, files)).length).toBe(2);
  const first = await chosen(page, files);
  expect(best).toEqual(expect.arrayContaining(first));
  await suggestions
    .getByRole("button", { name: "Give stars to 5 photos" })
    .click();
  await expect(inFilmstrip(page, blurred.name)).toHaveAccessibleDescription(
    "1 star It may be blurry.",
  );
  for (const name of first) {
    await expect(inFilmstrip(page, name)).toHaveAccessibleDescription(
      /^[45] stars/,
    );
  }
  await suggestions
    .getByRole("button", { name: "Take back the stars (5)" })
    .click();
  await expect(inFilmstrip(page, blurred.name)).toHaveAccessibleDescription(
    "It may be blurry.",
  );

  // Nothing is looked at twice.
  await page.reload();
  await enterLibrary(page, "Sort");
  await expect(button(page, "Blurry (1)")).toBeEnabled();
  await expect(page.getByText("All photos are checked.")).toBeVisible();
});

test("a photo that is there twice is found, whatever its name", async ({
  page,
}) => {
  const copy = { ...street, name: "_DSC0999.JPG" };
  await openFolder(page, [street, other, copy]);
  await enterLibrary(page, "Sort");
  await button(page, "Check 3 photos").click();
  await button(page, "Exact copies (1)").click();
  await expect(inFilmstrip(page, copy.name)).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(button(page, "Best (2)")).toBeEnabled();
});

test("checking stops when asked to, and goes on from there", async ({
  page,
}) => {
  await openFolder(page, [street, other, two]);
  await enterLibrary(page, "Sort");
  await button(page, "Check 3 photos").click();
  await button(page, "Stop checking").click();
  await button(page, /^Check \d/).click();
  await expect(page.getByText("All photos are checked.")).toBeVisible();
  await expect(button(page, "Best (3)")).toBeEnabled();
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
  await inFilmstrip(page, dark.name).click({ modifiers: ["Shift"] });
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
