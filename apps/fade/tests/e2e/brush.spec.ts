import type { Page } from "@playwright/test";
import type { Color } from "./folder";
import { expect, test } from "@playwright/test";
import {
  colorsAt,
  enter,
  fixture,
  openFolder,
  photo,
  press,
  slider,
  versions,
} from "./folder";

/** Painting where an overlay shows. */

const { name, bytes } = fixture("_DSC0385.JPG");

/** On the line that the tests paint along, and far from it. */
const painted = [0.3, 0.5, 0.7].map((x) => [x, 0.5] as const);
const others = [0.05, 0.9].flatMap((y) =>
  [0.2, 0.8].map((x) => [x, y] as const),
);

const on = (page: Page) => colorsAt(page, name, painted);
const off = (page: Page) => colorsAt(page, name, others);
const sum = (color: Color) => color[0] + color[1] + color[2];
const redness = ([r, g, b]: Color) => r - Math.max(g, b);

async function dragOver(page: Page, from: number, to: number, y = 0.5) {
  const box = (await photo(page, name).boundingBox())!;
  const at = (x: number) =>
    [box.x + x * box.width, box.y + y * box.height] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at((from + to) / 2), { steps: 5 });
  await page.mouse.move(...at(to), { steps: 5 });
  await page.mouse.up();
}

const isBrighter = (now: Color[], before: Color[]) =>
  now.map((color, i) => sum(color) > sum(before[i]!) + 20);

let before: { on: Color[]; off: Color[] };

test.beforeEach(async ({ page }) => {
  await openFolder(page, [{ name, bytes }]);
  before = { on: await on(page), off: await off(page) };
  await page.getByRole("button", { name: "Add brush" }).click();
  await expect(slider(page, "Brush size")).toBeVisible();
});

test("a painted overlay shows where it was painted, and not where erased", async ({
  page,
}) => {
  await dragOver(page, 0.2, 0.8);
  // Until it changes something, the mask itself shows.
  await expect
    .poll(async () => (await on(page)).every((color) => redness(color) > 40))
    .toBe(true);
  expect(await off(page)).toEqual(before.off);

  await press(page, "Exposure", "End");
  await expect
    .poll(async () => isBrighter(await on(page), before.on))
    .toEqual([true, true, true]);
  expect(await off(page)).toEqual(before.off);

  await page.keyboard.down("Alt");
  await dragOver(page, 0.65, 0.75);
  await page.keyboard.up("Alt");
  await expect
    .poll(async () => isBrighter(await on(page), before.on))
    .toEqual([true, true, false]);
  await page.getByRole("switch", { name: "Erase" }).click();
  await dragOver(page, 0.25, 0.35);
  await expect
    .poll(async () => isBrighter(await on(page), before.on))
    .toEqual([false, true, false]);

  await page.getByRole("switch", { name: "Invert mask" }).click();
  await expect
    .poll(async () => isBrighter(await on(page), before.on))
    .toEqual([true, false, true]);

  // It is an edit like any other.
  await expect(versions(page)).not.toHaveCount(1);
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect.poll(() => on(page)).toEqual(before.on);
});

test("the mask of any overlay can be shown", async ({ page }) => {
  await page.getByRole("button", { name: "Add linear" }).click();
  await press(page, "Exposure", "ArrowRight");
  await press(page, "Exposure", "ArrowLeft");
  // It has been set, to what changes nothing.
  await expect.poll(() => off(page)).toEqual(before.off);
  await page.getByRole("switch", { name: "Show mask" }).click();
  const top = async () => redness((await off(page))[0]!);
  await expect.poll(top).toBeGreaterThan(40);
  await page.getByRole("switch", { name: "Show mask" }).click();
  await expect.poll(() => off(page)).toEqual(before.off);
});

test("painting goes under the pointer in a turned, zoomed photo", async ({
  page,
}) => {
  await enter(page, "Frame");
  await page.getByRole("button", { name: "Turn right" }).click();
  await enter(page, "Color");
  await expect
    .poll(async () => {
      const { width, height } = (await photo(page, name).boundingBox())!;
      return width > height;
    })
    .toBe(true);
  await page.getByRole("button", { name: "Full size" }).click();
  await expect(page.getByRole("status", { name: "Zoom level" })).toHaveText(
    "100%",
  );
  const stage = (await page
    .getByRole("group", { name: /^Photo/ })
    .boundingBox())!;
  const [x, y] = [stage.x + stage.width * 0.4, stage.y + stage.height * 0.3];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(stage.x + 5, stage.y + 5);
  /** Of what is on screen, whichever canvas shows it. */
  const rednessAt = async (places: Array<readonly [number, number]>) => {
    const image = await page.screenshot({ scale: "css" });
    return page.evaluate(
      async ({ encoded, places }) => {
        const data = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([data]));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        return places.map(([x, y]) => {
          const [r, g, b] = context.getImageData(x, y, 1, 1).data;
          return r! - Math.max(g!, b!);
        });
      },
      { encoded: image.toString("base64"), places },
    );
  };
  await expect
    .poll(async () => {
      const [start, end, above] = await rednessAt([
        ...([
          [x, y],
          [x + 40, y],
          [x + 20, y - 90],
        ] as const),
      ]);
      return [start! > 40, end! > 40, above! > 40];
    })
    .toEqual([true, true, false]);
});

test("two fingers zoom without leaving paint", async ({ page }) => {
  const box = (await photo(page, name).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const devtools = await page.context().newCDPSession(page);
  const touch = (type: string, ...xs: number[]) =>
    devtools.send("Input.dispatchTouchEvent", {
      type: `touch${type}` as "touchStart",
      touchPoints: xs.map((x, id) => ({ x, y, id })),
    });
  await touch("Start", x - 40);
  await touch("Start", x - 40, x + 40);
  await touch("Move", x - 80, x + 80);
  await touch("Move", x - 100, x + 100);
  await touch("End");
  await page.keyboard.press("z");
  await expect(page.getByRole("button", { name: "Full size" })).toBeVisible();
  await expect.poll(() => on(page)).toEqual(before.on);
});
