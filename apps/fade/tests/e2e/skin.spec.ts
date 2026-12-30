import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  fixture,
  openFolder,
  photo,
  picture,
  settled,
  slider,
  versions,
} from "./folder";

/**
 * Retouching skin, on NASA's portrait of Eileen Collins next to its mirror
 * image. The blemishes are drawn on it, so it is known where they are.
 */

const two = fixture("two-people.jpg");
const { name } = two;

/** Fractions of the photo: on both cheeks of both. */
const Blemishes = [
  [0.187, 0.235],
  [0.245, 0.255],
  [0.813, 0.235],
  [0.755, 0.255],
] as const;
/** Hair, and the wall between them. */
const Elsewhere = [
  [0.215, 0.09],
  [0.785, 0.09],
  [0.34, 0.05],
] as const;
const Cheeks = [
  [0.245, 0.235],
  [0.755, 0.235],
] as const;

async function withBlemishes(page: Page) {
  await page.goto("/");
  const url = await page.evaluate(
    async ({ photo, places }) => {
      const answer = await fetch(photo);
      const bitmap = await createImageBitmap(await answer.blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      context.fillStyle = "rgb(120 40 30 / 55%)";
      for (const [x, y] of places) {
        context.beginPath();
        const radius = canvas.height * 0.005;
        context.arc(x * canvas.width, y * canvas.height, radius, 0, 7);
        context.fill();
      }
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    {
      photo: `data:image/jpeg;base64,${Buffer.from(two.bytes).toString("base64")}`,
      places: Blemishes,
    },
  );
  return { name: "blemishes.png", bytes: Uint8Array.from(url) };
}

type Places = ReadonlyArray<readonly [number, number]>;
/** How far each place is from what it was, as the largest of its channels. */
async function moved(page: Page, name: string, places: Places, was: Colors) {
  const now = await colorsAt(page, name, places);
  return now.map((color, i) =>
    Math.max(...color.map((value, n) => Math.abs(value - was[i]![n]!))),
  );
}
type Colors = Awaited<ReturnType<typeof colorsAt>>;

test("a press retouches the skin of everyone, and only that", async ({
  page,
}) => {
  await openFolder(page, [two], "/?workspace=effects");
  const plain = await settled(page, name);
  const [cheeks, others] = [
    await colorsAt(page, name, Cheeks),
    await colorsAt(page, name, Elsewhere),
  ];
  await page.getByRole("button", { name: "Retouch people" }).click();
  await page.getByRole("menuitem", { name: "Add skin retouch" }).click();
  await expect(slider(page, "Smoothing")).toHaveAttribute(
    "aria-valuenow",
    "0.5",
  );
  // Nothing says that it looks for people once it has found them.
  await expect.poll(() => picture(page, name)).not.toBe(plain);
  await slider(page, "Smoothing").press("End");
  await slider(page, "Even tone").press("End");
  await slider(page, "Less shine").press("End");
  await expect
    .poll(async () => Math.min(...(await moved(page, name, Cheeks, cheeks))))
    .toBeGreaterThan(1);
  await settled(page, name);
  // Retouched, and still the same skin.
  expect(Math.max(...(await moved(page, name, Cheeks, cheeks)))).toBeLessThan(
    70,
  );
  expect(
    Math.max(...(await moved(page, name, Elsewhere, others))),
  ).toBeLessThan(6);
});

test("blemishes are found, covered, and brought back in one step", async ({
  page,
}) => {
  const file = await withBlemishes(page);
  await openFolder(page, [file], "/?workspace=frame");
  const plain = await settled(page, file.name);
  const spots = await colorsAt(page, file.name, Blemishes);
  await page.getByRole("button", { name: "Heal spots" }).click();
  await page.getByRole("button", { name: "Find blemishes" }).click();
  await expect(page.getByText(/^\d+ blemishes covered$/)).toBeVisible();
  // Green is what a red spot has too little of.
  await expect
    .poll(async () => {
      const now = await colorsAt(page, file.name, Blemishes);
      return Math.min(...now.map(([, green], i) => green - spots[i]![1]));
    })
    .toBeGreaterThan(20);
  const list = page.getByRole("list", { name: "Spots" });
  const count = await list.getByRole("listitem").count();
  expect(count).toBeGreaterThanOrEqual(Blemishes.length);

  // Each can be taken away, and all of them came at once.
  await list
    .getByRole("button", { name: "Remove spot 1", exact: true })
    .click();
  await expect(list.getByRole("listitem")).toHaveCount(count - 1);
  await versions(page)
    .getByRole("button", { name: "Original", exact: true })
    .click();
  await expect.poll(() => picture(page, file.name)).toBe(plain);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("blemishes can be found with a thumb", async ({ page }) => {
    await openFolder(page, [two], "/?workspace=frame");
    await expect(photo(page, name)).toBeVisible();
    await page
      .getByRole("tablist", { name: "Tools" })
      .getByRole("tab", { name: "Heal" })
      .tap();
    const find = page.getByRole("button", { name: "Find blemishes" });
    await find.tap();
    await expect(page.getByText(/blemish(es)? (covered|found)$/)).toBeVisible();
  });
});
