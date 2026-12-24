import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  fixture,
  openFolder,
  photo,
  press,
  versions,
} from "./folder";

/** Exporting a photo, and what is in the file. */

const { name, bytes } = fixture("_DSC0385.JPG");
const middle = [[0.3, 0.3], [0.5, 0.5], [0.7, 0.6]] as const;

/** Answer the picker with a file in the browser's own storage. */
const preparePicker = (page: Page) =>
  page.evaluate(() => {
    (window as any).showSaveFilePicker = async ({
      suggestedName,
    }: {
      suggestedName: string;
    }) => {
      const root = await navigator.storage.getDirectory();
      return root.getFileHandle(suggestedName, { create: true });
    };
  });

/** Opens what was written, as another program would. */
const readExport = (page: Page, file: string) =>
  page.evaluate(
    async ({ file, middle }) => {
      const root = await navigator.storage.getDirectory();
      const written = await (await root.getFileHandle(file)).getFile();
      const bitmap = await createImageBitmap(written);
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const path = "/@id/@shikanime-studio/images";
      const { readExif }: typeof import("@shikanime-studio/images") =
        await import(/* @vite-ignore */ path);
      const effect = "/@id/effect";
      const { Effect }: typeof import("effect") = await import(
        /* @vite-ignore */ effect
      );
      const tags = await Effect.runPromise(
        readExif({ file: written, mimeType: "image/jpeg" }),
      );
      const start = new Uint8Array(await written.slice(0, 12).arrayBuffer());
      return {
        ...{ width, height, start: [...start] },
        tags: tags.map(({ tagId, value }) => [tagId, value]),
        colors: middle.map(([x, y]) => [
          ...context
            .getImageData(Math.floor(x * width), Math.floor(y * height), 1, 1)
            .data.slice(0, 3),
        ]),
      };
    },
    { file, middle },
  );

const openExport = async (page: Page) => {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  return page.getByRole("dialog");
};

test.beforeEach(async ({ page }) => {
  test.setTimeout(90000);
  await openFolder(page, [{ name, bytes }]);
  await preparePicker(page);
});

test("a photo is exported at full size, with its edits and camera", async ({
  page,
}) => {
  const before = await colorsAt(page, name, middle);
  await press(page, "Saturation", "Home");
  await page.getByRole("button", { name: "Turn right", exact: true }).click();
  await expect
    .poll(() =>
      photo(page, name).evaluate(
        (element) =>
          (element as HTMLCanvasElement).width >
          (element as HTMLCanvasElement).height,
      ),
    )
    .toBe(true);
  await expect(versions(page)).not.toHaveCount(1);
  const shown = await colorsAt(page, name, middle);
  expect(shown).not.toEqual(before);

  const dialog = await openExport(page);
  await expect(dialog.getByText("876 × 584 pixels")).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.getByText("Saved as _DSC0385.jpg")).toBeVisible({
    timeout: 20000,
  });

  const file = await readExport(page, "_DSC0385.jpg");
  expect([file.width, file.height]).toEqual([876, 584]);
  expect(file.start.slice(0, 2)).toEqual([0xff, 0xd8]);
  file.colors.forEach((color, i) => {
    color.forEach((value, channel) => {
      expect(Math.abs(value - shown[i]![channel]!)).toBeLessThan(25);
    });
  });
  // The camera, and nothing that says which way up: that is done.
  const ids = file.tags.map(([tagId]) => tagId);
  expect(ids).toContain(0x0110);
  expect(ids).not.toContain(0x0112);
});

test("a photo is exported in another format and size, which are remembered", async ({
  page,
}) => {
  const dialog = await openExport(page);
  await dialog.getByRole("radio", { name: "PNG" }).click();
  await expect(dialog.getByRole("slider")).toHaveCount(0);
  await dialog.getByRole("radio", { name: "WebP" }).click();
  await dialog.getByRole("combobox", { name: "Longest side" }).click();
  await page.getByRole("option", { name: "1080 pixels" }).click();
  // It is never made larger than it is.
  await expect(dialog.getByText("584 × 876 pixels")).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.getByText("Saved as _DSC0385.webp")).toBeVisible({
    timeout: 20000,
  });
  const { width, height, start } = await readExport(page, "_DSC0385.webp");
  expect([width, height]).toEqual([584, 876]);
  expect(String.fromCharCode(...start.slice(8))).toBe("WEBP");

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await openExport(page);
  await expect(dialog.getByRole("radio", { name: "WebP" })).toBeChecked();
});
