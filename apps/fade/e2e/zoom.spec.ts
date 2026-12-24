import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { openFolder, photo, press } from "./folder";

/** Looking at a photo from closer by, down to its single pixels. */

const [width, height] = [2400, 1600];
const name = "map.bmp";

/** A photo in which the color of each pixel says where it is. */
function mapFile() {
  const row = width * 3;
  const bytes = Buffer.alloc(54 + row * height);
  bytes.write("BM");
  bytes.writeUInt32LE(bytes.length, 2);
  bytes.writeUInt32LE(54, 10);
  bytes.writeUInt32LE(40, 14);
  bytes.writeInt32LE(width, 18);
  // Negative: the first row is at the top.
  bytes.writeInt32LE(-height, 22);
  bytes.writeUInt16LE(1, 26);
  bytes.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = 54 + y * row + x * 3;
      bytes[at] = (x >> 8) * 16 + (y >> 8);
      bytes[at + 1] = y & 255;
      bytes[at + 2] = x & 255;
    }
  }
  return bytes;
}
const file = { name, bytes: mapFile() };

type Place = readonly [number, number];

/** The colors at places on the screen, as the user sees them. */
async function screenColors(page: Page, places: readonly Place[]) {
  const image = await page.screenshot({ scale: "css" });
  return page.evaluate(
    async ({ encoded, places }) => {
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      return places.map(([x, y]) => [
        ...context.getImageData(x, y, 1, 1).data.slice(0, 3),
      ]);
    },
    { encoded: image.toString("base64"), places },
  );
}

/** Which pixels of the photo are at places on the screen. */
const pixelsAt = async (page: Page, places: readonly Place[]) =>
  (await screenColors(page, places)).map(
    ([r, g, b]) => [(b! >> 4) * 256 + r!, (b! & 15) * 256 + g!] as const,
  );

/** The middle of the photo's space, and places around it. */
async function around(page: Page) {
  const stage = page.getByRole("group", { name: /^Photo/ });
  const box = (await stage.boundingBox())!;
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  return {
    ...{ stage, x, y },
    places: [[x, y], [x + 1, y], [x, y + 1], [x - 150, y - 90]] as Place[],
  };
}

const level = (page: Page) => page.getByRole("status", { name: "Zoom level" });
const controls = (page: Page) => page.getByRole("group", { name: "Zoom" });

/** Each pixel of the screen shows one of the photo, with `at` in the middle. */
const showsPixels = async (page: Page, at: Place) => {
  const { places } = await around(page);
  const [x, y] = at;
  await expect
    .poll(() => pixelsAt(page, places))
    .toEqual([[x, y], [x + 1, y], [x, y + 1], [x - 150, y - 90]]);
};
const middle = async (page: Page) => {
  const { places } = await around(page);
  return (await pixelsAt(page, places))[0]!;
};

test.beforeEach(async ({ page }) => {
  test.setTimeout(90000);
  await openFolder(page, [file]);
});

test("100% shows each pixel, and dragging moves by as many", async ({
  page,
}) => {
  await expect(photo(page, name)).toBeVisible();
  const fit = await level(page).textContent();
  expect(Number.parseInt(fit!)).toBeLessThan(100);
  await controls(page).getByRole("button", { name: "Full size" }).click();
  await expect(level(page)).toHaveText("100%");
  const { x, y, stage } = await around(page);
  await expect
    .poll(async () => {
      const [left, top] = await middle(page);
      return Math.hypot(left - width / 2, top - height / 2);
    })
    .toBeLessThan(3);
  const start = await middle(page);
  await showsPixels(page, start);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y - 25, { steps: 4 });
  await page.mouse.move(x - 120, y + 60, { steps: 4 });
  await page.mouse.up();
  const dragged = [start[0] + 120, start[1] - 60] as const;
  await showsPixels(page, dragged);

  await page.mouse.wheel(30, 50);
  await showsPixels(page, [dragged[0] + 30, dragged[1] + 50]);

  // Far past the corner, the photo stops at its edge.
  await page.mouse.wheel(-9000, -9000);
  const box = (await stage.boundingBox())!;
  const corner = [Math.ceil(box.x), Math.ceil(box.y)] as const;
  await expect
    .poll(async () => (await pixelsAt(page, [corner]))[0]!)
    .toEqual([0, 0]);

  await controls(page).getByRole("button", { name: "Fit" }).click();
  await expect(level(page)).toHaveText(fit!);
});

test("the wheel zooms in on what is under the pointer", async ({ page }) => {
  await photo(page, name).hover();
  await page.keyboard.press("z");
  await expect(level(page)).toHaveText("100%");
  const { x, y } = await around(page);
  const spot = [x + 130, y - 70] as const;
  const under = async () => (await pixelsAt(page, [spot]))[0]!;
  await showsPixels(page, await middle(page));
  const before = await under();
  await page.mouse.move(...spot);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await expect(level(page)).toHaveText("223%");
  await expect
    .poll(async () => {
      const [left, top] = await under();
      return Math.max(Math.abs(left - before[0]), Math.abs(top - before[1]));
    })
    .toBeLessThanOrEqual(1);
});

test("the keyboard zooms and moves, and does not change photo", async ({
  page,
}) => {
  await page.keyboard.press("z");
  await expect(level(page)).toHaveText("100%");
  const { stage } = await around(page);
  await showsPixels(page, await middle(page));
  const start = await middle(page);
  await stage.focus();
  await page.keyboard.press("ArrowRight");
  const step = await stage.evaluate(({ clientWidth }) => clientWidth / 10);
  await expect
    .poll(async () => (await middle(page))[0] - start[0])
    .toBeGreaterThan(step - 2);
  await expect(page.getByText("1 / 1")).toBeVisible();

  await page.keyboard.press("+");
  await expect(level(page)).toHaveText("200%");
  // Each pixel is now a square of four, and stays sharp.
  const { x, y } = await around(page);
  const row = Array.from({ length: 6 }, (_, i) => [x + i, y] as const);
  await expect
    .poll(async () => {
      const columns = (await pixelsAt(page, row)).map(([at]) => at);
      return columns.at(-1)! - columns[0]!;
    })
    .toBeGreaterThanOrEqual(2);
  await page.keyboard.press("-");
  await expect(level(page)).toHaveText("100%");
  await page.keyboard.press("-");
  await page.keyboard.press("-");
  await expect(level(page)).not.toHaveText("100%");
});

test("edits show up close, over all of the photo", async ({ page }) => {
  await page.keyboard.press("z");
  await expect(level(page)).toHaveText("100%");
  await showsPixels(page, await middle(page));
  const { places } = await around(page);
  await press(page, "Saturation", "Home");
  await expect
    .poll(async () =>
      (await screenColors(page, places)).every(
        (color) => Math.max(...color) - Math.min(...color) < 2,
      ),
    )
    .toBe(true);
});

test("two fingers pinch the photo, and one moves it", async ({ page }) => {
  await page.keyboard.press("z");
  await expect(level(page)).toHaveText("100%");
  await showsPixels(page, await middle(page));
  const start = await middle(page);
  const { x, y } = await around(page);
  const devtools = await page.context().newCDPSession(page);
  const touch = (type: "Start" | "Move" | "End", ...points: Place[]) =>
    devtools.send("Input.dispatchTouchEvent", {
      type: `touch${type}`,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    });
  await touch("Start", [x, y]);
  await touch("Move", [x - 30, y - 20]);
  await touch("Move", [x - 60, y - 40]);
  await touch("End");
  await showsPixels(page, [start[0] + 60, start[1] + 40]);

  await touch("Start", [x - 50, y], [x + 50, y]);
  await touch("Move", [x - 75, y], [x + 75, y]);
  await touch("Move", [x - 100, y], [x + 100, y]);
  await touch("End");
  await expect(level(page)).toHaveText("200%");
  const now = await middle(page);
  expect(Math.abs(now[0] - start[0] - 60)).toBeLessThanOrEqual(2);
  expect(Math.abs(now[1] - start[1] - 40)).toBeLessThanOrEqual(2);
});
