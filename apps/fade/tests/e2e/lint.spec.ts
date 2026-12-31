import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { DrawnFaces, drawnPeople, DrawnSize } from "../testings/drawn-face";
import { colorsAt, openFolder, settled } from "../testings/folder";

/**
 * Lint on the clothes of two people who are only drawn. It is drawn as well, so
 * it is known where it is.
 */

type Spots = ReadonlyArray<readonly [number, number]>;

const placesOf = (spots: Spots) =>
  DrawnFaces.flatMap(({ x, y }) =>
    spots.map(([right, below]): readonly [number, number] => [
      (x + right) / DrawnSize.width,
      (y + below) / DrawnSize.height,
    ]),
  );
/** Pixels from between the eyes, on what they wear and on the wall. */
const Lint = placesOf([
  [-110, 420],
  [-20, 460],
  [90, 400],
]);
const Wall = placesOf([[250, -200]]);

async function withLint(page: Page) {
  const { bytes } = await drawnPeople(page);
  const linty = await page.evaluate(
    async ({ drawn, places }) => {
      const bitmap = await createImageBitmap(
        new Blob([Uint8Array.from(drawn)]),
      );
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      context.fillStyle = "#d8dde0";
      for (const [x, y] of places) {
        context.beginPath();
        context.arc(x * canvas.width, y * canvas.height, 3, 0, 7);
        context.fill();
      }
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    { drawn: [...bytes], places: [...Lint, ...Wall] },
  );
  return { name: "lint.png", bytes: Uint8Array.from(linty) };
}

test("lint is found on clothes, and covered with the cloth around it", async ({
  page,
}) => {
  const file = await withLint(page);
  await openFolder(page, [file], "frame");
  await settled(page, file.name);
  const before = await colorsAt(page, file.name, Wall);
  await page.getByRole("button", { name: "Heal spots" }).click();
  await page.getByRole("button", { name: "Find lint" }).click();
  await expect(
    page.getByText(`${Lint.length} bits of lint covered`, { exact: true }),
  ).toBeVisible();
  // The cloth is dark, and lint is not.
  await expect
    .poll(async () => {
      const now = await colorsAt(page, file.name, Lint);
      return Math.max(...now.map(([red]) => red));
    })
    .toBeLessThan(80);
  expect(await colorsAt(page, file.name, Wall)).toEqual(before);
});
