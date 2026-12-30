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

/** Bending a photo by hand. */

const [Width, Height] = [900, 600];
const Dark = 20;
const Range = 210;
/** The color of each place says where it is: red across, and green down. */
const map = bitmapFile("map.bmp", Width, Height, (x, y) => [
  Math.round(Dark + (x / (Width - 1)) * Range),
  Math.round(Dark + (y / (Height - 1)) * Range),
  90,
]);
const { name } = map;

type Place = readonly [x: number, y: number];
const placeOf = ([red, green]: Color): Place => [
  (red - Dark) / Range,
  (green - Dark) / Range,
];
/** Which place of the photo as it was is seen at each of these. */
const seenAt = async (page: Page, places: readonly Place[]) =>
  (await colorsAt(page, name, places)).map(placeOf);
/** How far that is from where it should be, in widths of the photo. */
const off = async (page: Page, at: Place, wanted: Place) => {
  const [seen] = await seenAt(page, [at]);
  return Math.hypot(seen![0] - wanted[0], seen![1] - wanted[1]);
};
/** Two steps of the 210 that the colors have, and what drawing rounds. */
const Near = 0.015;

const [From, To]: readonly Place[] = [
  [0.4, 0.5],
  [0.5, 0.42],
];
/** Further away than the ring is wide. */
const Far: readonly Place[] = [
  [0.1, 0.1],
  [0.8, 0.8],
  [0.4, 0.95],
];

async function onPage(page: Page, [x, y]: Place) {
  const box = (await photo(page, name).boundingBox())!;
  return [box.x + x * box.width, box.y + y * box.height] as const;
}

async function takeTool(page: Page, kind: "Push" | "Enlarge" | "Shrink") {
  await page.getByRole("button", { name: "Shape by hand" }).click();
  await page.getByRole("radio", { name: kind, exact: true }).click();
  await press(page, "Strength", "End");
}

async function push(page: Page) {
  await page.mouse.move(...(await onPage(page, From!)));
  await page.mouse.down();
  await page.mouse.move(...(await onPage(page, To!)), { steps: 12 });
  await page.mouse.up();
}

const step = (page: Page, text: string) =>
  versions(page).getByRole("button", { name: text, exact: true }).first();

test("what is pushed goes along, and the rest stays", async ({ page }) => {
  await openFolder(page, [map], "/?workspace=frame");
  const plain = await settled(page, name);
  const others = await colorsAt(page, name, Far);
  expect(await off(page, To!, To!)).toBeLessThan(Near);
  await takeTool(page, "Push");
  await push(page);
  await expect.poll(() => off(page, To!, From!)).toBeLessThan(Near);
  expect(await colorsAt(page, name, Far)).toEqual(others);
  const bent = await settled(page, name);

  // It is a step like any other: one can go back to before it, and return.
  await expect(step(page, "Shape")).toBeVisible();
  await step(page, "Original").click();
  await expect.poll(() => settled(page, name)).toBe(plain);
  await step(page, "Shape").click();
  await expect.poll(() => settled(page, name)).toBe(bent);
  await page.getByRole("button", { name: "Undo all shaping" }).click();
  await expect.poll(() => settled(page, name)).toBe(plain);
  await page.getByRole("button", { name: "Done shaping" }).click();
  await expect(page.getByRole("slider", { name: "Ring size" })).toHaveCount(0);
});

test("a click makes what is under it larger, or smaller", async ({ page }) => {
  await openFolder(page, [map], "/?workspace=frame");
  const beside: readonly Place[] = [
    [To![0] - 0.02, To![1]],
    [To![0] + 0.02, To![1]],
  ];
  /** How much of the photo there is between two places. */
  const between = async () => {
    const [left, right] = await seenAt(page, beside);
    return (right![0] - left![0]) / 0.04;
  };
  await expect.poll(between).toBeGreaterThan(0.85);
  await takeTool(page, "Enlarge");
  const click = async (times: number) => {
    const at = await onPage(page, To!);
    for (let i = 0; i < times; i++) await page.mouse.click(...at);
  };
  await click(3);
  await expect.poll(between).toBeLessThan(0.7);
  await page.getByRole("radio", { name: "Shrink", exact: true }).click();
  await click(6);
  await expect.poll(between).toBeGreaterThan(1.3);
});

test("a turned photo is bent where it is touched", async ({ page }) => {
  await openFolder(page, [map], "/?workspace=frame");
  await takeTool(page, "Push");
  await push(page);
  await expect.poll(() => off(page, To!, From!)).toBeLessThan(Near);
  // Turned a quarter to the left, what was at the right is at the top.
  await page.getByRole("button", { name: "Turn left" }).click();
  const turned: Place = [To![1], 1 - To![0]];
  await expect.poll(() => off(page, turned, From!)).toBeLessThan(Near);
  // Bent once more, now on its side.
  await page.mouse.move(...(await onPage(page, turned)));
  await page.mouse.down();
  const next: Place = [turned[0] + 0.1, turned[1]];
  await page.mouse.move(...(await onPage(page, next)), { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => off(page, next, From!)).toBeLessThan(Near);
});

test("the export is bent as well", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
  });
  await openFolder(page, [map], "/?workspace=frame");
  await takeTool(page, "Push");
  await push(page);
  await expect.poll(() => off(page, To!, From!)).toBeLessThan(Near);

  await enter(page, "Export");
  const tools = page.getByRole("group", { name: "Export tools" });
  await expect(tools.getByText(`${Width} × ${Height} pixels`)).toBeVisible();
  await choose(page, "Format", "PNG");
  const download = page.waitForEvent("download");
  await tools.getByRole("button", { name: "Export photo" }).click();
  const file = await readFile(await (await download).path());
  const color = await page.evaluate(
    async ({ base64, at: [x, y] }) => {
      const answer = await fetch(`data:image/png;base64,${base64}`);
      const bitmap = await createImageBitmap(await answer.blob());
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(x * width, y * height, 1, 1);
      return [data[0]!, data[1]!, data[2]!] as const;
    },
    { base64: file.toString("base64"), at: To! },
  );
  const [x, y] = placeOf(color);
  expect(Math.hypot(x - From![0], y - From![1])).toBeLessThan(Near);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("a finger bends, and two only move the photo", async ({ page }) => {
    await openFolder(page, [map], "/?workspace=frame");
    await expect(photo(page, name)).toBeVisible();
    await page
      .getByRole("tablist", { name: "Tools" })
      .getByRole("tab", { name: "Shape" })
      .tap();
    await press(page, "Strength", "End");
    const client = await page.context().newCDPSession(page);
    const touch = async (
      type: "touchStart" | "touchMove" | "touchEnd",
      ...places: Place[]
    ) => {
      const touchPoints = [];
      for (const place of places) {
        const [x, y] = await onPage(page, place);
        touchPoints.push({ x, y });
      }
      await client.send("Input.dispatchTouchEvent", { type, touchPoints });
    };
    const before = await settled(page, name);
    await touch("touchStart", From!);
    await touch("touchStart", From!, [0.7, 0.7]);
    await touch("touchEnd");
    await expect.poll(() => settled(page, name)).toBe(before);
    await expect(
      page.getByRole("button", { name: "Undo all shaping" }),
    ).toBeDisabled();

    await touch("touchStart", From!);
    for (let i = 1; i <= 10; i++) {
      const part = i / 10;
      await touch("touchMove", [
        From![0] + (To![0] - From![0]) * part,
        From![1] + (To![1] - From![1]) * part,
      ]);
    }
    await touch("touchEnd");
    await expect.poll(() => off(page, To!, From!)).toBeLessThan(0.025);
  });
});
