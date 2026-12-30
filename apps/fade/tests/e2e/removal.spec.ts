import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { bitmapFile } from "./chart";
import {
  choose,
  colorsAt,
  enter,
  openFolder,
  photo,
  press,
  settled,
  versions,
} from "./folder";

/** Removing objects from a photo. */

const Width = 900;
const Height = 600;
/** Where the backdrop meets the floor. */
const Floor = 420;

/** A studio: light that falls off, a floor, and the grain of a camera. */
const studioAt = (x: number, y: number): Color => {
  const away = Math.hypot((x - 430) / 700, (y - 200) / 500);
  const grain = ((x * 7919 + y * 104729) % 7) - 3;
  const light = 175 - 70 * away + grain;
  return y < Floor
    ? [light, light, light + 8]
    : [light * 0.5, light * 0.45, light * 0.4];
};
/** A light stand that someone left in the photo. */
const isStand = (x: number, y: number) =>
  (Math.abs(x - 600) < 12 && y > 120 && y < 520) ||
  (Math.abs(x - 600) < 60 && Math.abs(y - 520) < 9);

const studio = bitmapFile("studio.bmp", Width, Height, (x, y) => {
  if (isStand(x, y)) return [16, 14, 12];
  const [red, green, blue] = studioAt(x, y).map(Math.round);
  return [red!, green!, blue!];
});
const { name } = studio;

type Place = readonly [x: number, y: number];
const inPhoto = ([x, y]: Place): Place => [x / Width, y / Height];

/** On the stand, all the way down, and on its foot. */
const Covered: readonly Place[] = [
  ...[140, 220, 300, 380, 405, 435, 470, 505].map((y) => [600, y] as const),
  ...[555, 645].map((x) => [x, 520] as const),
];
/** Next to where anything was painted. */
const Elsewhere: readonly Place[] = [
  ...[500, 700].flatMap((x) => [150, 300, 460].map((y) => [x, y] as const)),
];

/** How far the colors are from those of the studio without the stand. */
const off = (colors: readonly Color[], places: readonly Place[]) =>
  Math.max(
    ...colors.map((color, i) => {
      const without = studioAt(...places[i]!);
      return Math.max(
        ...color.map((value, n) => Math.abs(value - without[n]!)),
      );
    }),
  );
const standLeft = async (page: Page) =>
  off(await colorsAt(page, name, Covered.map(inPhoto)), Covered);

/** Down the stand, and along its foot. */
const Stroke: readonly Place[] = [
  [600, 116],
  [600, 300],
  [600, 520],
  [540, 520],
  [660, 520],
];

async function paint(page: Page, places: readonly Place[]) {
  const box = (await photo(page, name).boundingBox())!;
  const onPage = (place: Place) => {
    const [x, y] = inPhoto(place);
    return [box.x + x * box.width, box.y + y * box.height] as const;
  };
  await page.mouse.move(...onPage(places[0]!));
  await page.mouse.down();
  for (const place of places.slice(1)) {
    await page.mouse.move(...onPage(place), { steps: 8 });
  }
  await page.mouse.up();
}

async function takeRemover(page: Page) {
  await page.getByRole("button", { name: "Heal spots" }).click();
  await page.getByRole("radio", { name: "Remove", exact: true }).click();
  // Wider than the stand.
  await press(page, "Spot size", "ArrowRight", 3);
}
const circled = (page: Page, label: string) =>
  page.locator(`path[aria-label="${label}"]`);

test("what is painted over is gone, and the light and the floor go on", async ({
  page,
}) => {
  await openFolder(page, [studio], "/?workspace=frame");
  const plain = await settled(page, name);
  const others = await colorsAt(page, name, Elsewhere.map(inPhoto));
  expect(await standLeft(page)).toBeGreaterThan(50);
  await takeRemover(page);
  await paint(page, Stroke);
  // It is off by the grain, and by no more than an eye could see.
  await expect.poll(() => standLeft(page)).toBeLessThan(16);
  expect(await colorsAt(page, name, Elsewhere.map(inPhoto))).toEqual(others);
  await expect(circled(page, "Spot 1")).toBeVisible();
  await expect(circled(page, "Source of spot 1")).toHaveCount(0);

  // It is a step like any other: one can go back to before it, and return.
  const step = (name: string) =>
    versions(page).getByRole("button", { name, exact: true }).first();
  await expect(step("Heal")).toBeVisible();
  await step("Original").click();
  await expect.poll(() => settled(page, name)).toBe(plain);
  await step("Heal").click();
  await expect.poll(() => standLeft(page)).toBeLessThan(16);
  await page.getByRole("button", { name: "Remove spot 1" }).click();
  await expect.poll(() => settled(page, name)).toBe(plain);
});

test("a removed object is not in the export either, nor after a visit", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
  });
  await openFolder(page, [studio], "/?workspace=frame");
  await takeRemover(page);
  await paint(page, Stroke);
  await expect.poll(() => standLeft(page)).toBeLessThan(16);

  await enter(page, "Export");
  const tools = page.getByRole("group", { name: "Export tools" });
  await expect(tools.getByText(`${Width} × ${Height} pixels`)).toBeVisible();
  await choose(page, "Format", "PNG");
  const download = page.waitForEvent("download");
  await tools.getByRole("button", { name: "Export photo" }).click();
  const file = await readFile(await (await download).path());
  const colors = await page.evaluate(
    async ({ base64, places }) => {
      const answer = await fetch(`data:image/png;base64,${base64}`);
      const bitmap = await createImageBitmap(await answer.blob());
      const context = new OffscreenCanvas(
        bitmap.width,
        bitmap.height,
      ).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return places.map(([x, y]) => {
        const { data } = context.getImageData(x, y, 1, 1);
        return [data[0]!, data[1]!, data[2]!] as const;
      });
    },
    { base64: file.toString("base64"), places: Covered },
  );
  expect(off(colors, Covered)).toBeLessThan(20);
});

test("an object that fills the photo stays, and it is said why", async ({
  page,
}) => {
  await openFolder(page, [studio], "/?workspace=frame");
  const plain = await settled(page, name);
  await takeRemover(page);
  await press(page, "Spot size", "End");
  await paint(page, [
    ...[60, 300, 540].flatMap((y) => [
      [20, y] as const,
      [880, y] as const,
      [20, y] as const,
    ]),
  ]);
  await expect(page.getByRole("status", { name: "Removing" })).toHaveText(
    "There is too little around it to cover it with. Paint over less.",
  );
  expect(await settled(page, name)).toBe(plain);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("a finger removes an object", async ({ page }) => {
    await openFolder(page, [studio], "/?workspace=frame");
    await expect(photo(page, name)).toBeVisible();
    await page
      .getByRole("tablist", { name: "Tools" })
      .getByRole("tab", { name: "Heal" })
      .tap();
    await page.getByRole("radio", { name: "Remove", exact: true }).tap();
    await press(page, "Spot size", "ArrowRight", 3);
    const box = (await photo(page, name).boundingBox())!;
    const touches = Stroke.map((place) => {
      const [x, y] = inPhoto(place);
      return { x: box.x + x * box.width, y: box.y + y * box.height };
    });
    const client = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove", index: number) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: [touches[index]!],
      });
    await send("touchStart", 0);
    for (const index of touches.keys()) await send("touchMove", index);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect.poll(() => standLeft(page)).toBeLessThan(16);
  });
});
