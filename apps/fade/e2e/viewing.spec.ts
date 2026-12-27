import type { RafFixture } from "../../../packages/images/src/codec/raf-fixture";
import { expect, test } from "@playwright/test";
import {
  buildRaf,
  XTrans,
} from "../../../packages/images/src/codec/raf-fixture";
import {
  colorsAt,
  enter,
  fixture,
  openFolder,
  photo,
  press,
  select,
  slider,
} from "./folder";

/** Opening files of every kind, and moving between them. */

const Black = 256;
const [width, height] = [120, 96];

/** A sensor that saw one orange. */
const orangeRaf = (options: Partial<RafFixture>) =>
  buildRaf({
    ...{ width, height, black: Black, bits: 12, pattern: XTrans },
    crop: { x: 6, y: 6, width: 108, height: 72 },
    data: Uint16Array.from({ length: width * height }, (_, i) => {
      const [x, y] = [i % width, Math.floor(i / width)];
      return Black + [1500, 1000, 400][XTrans[(y % 6) * 6 + (x % 6)]!]!;
    }),
    whiteBalance: [300, 300, 300],
    ...options,
  });

const camera = fixture("_DSC0455.JPG");
const files = [
  { name: "1-plain.RAF", bytes: orangeRaf({}) },
  { name: "2-high.RAF", bytes: orangeRaf({ packed: "high" }) },
  { name: "3-low.RAF", bytes: orangeRaf({ packed: "low" }) },
  {
    // Compressed pixels cannot be read, but the camera adds a JPEG.
    name: "4-compressed.RAF",
    bytes: orangeRaf({ data: new Uint16Array(9), jpeg: camera.bytes }),
  },
  { ...camera, name: "5-camera.JPG" },
  { name: "6-notes.txt", bytes: new TextEncoder().encode("Some notes") },
];
const [plain, high, low, compressed, jpeg, notes] = files.map(
  ({ name }) => name,
) as [string, string, string, string, string, string];

test.beforeEach(async ({ page }) => {
  test.setTimeout(90000);
  await openFolder(page, files);
});

test("a RAF shows what its sensor saw, however it is stored", async ({
  page,
}) => {
  for (const name of [plain, high, low]) {
    await enter(page, "Library");
    await select(page, name);
    await expect(page.getByText("108 × 72")).toBeVisible();
    await enter(page, "Color");
    await expect(photo(page, name)).toBeVisible();
    const colors = await colorsAt(page, name, [
      ...[[0, 0], [1, 0], [0.5, 0.5], [0, 1], [1, 1]],
    ] as Array<[number, number]>);
    const [first] = colors;
    expect(first![0]).toBeGreaterThan(first![1] + 20);
    expect(first![1]).toBeGreaterThan(first![2] + 20);
    for (const color of colors) {
      color.forEach((value, i) => {
        expect(Math.abs(value - first![i]!)).toBeLessThan(3);
      });
    }
  }
});

test("a RAF that cannot be read shows the JPEG inside it", async ({ page }) => {
  const points = [0.1, 0.3, 0.5, 0.7, 0.9].map((at) => [at, at] as const);
  await select(page, jpeg);
  await expect(photo(page, jpeg)).toBeVisible();
  const expected = await colorsAt(page, jpeg, points);
  await select(page, compressed);
  await expect(photo(page, compressed)).toBeVisible();
  expect(await colorsAt(page, compressed, points)).toEqual(expected);
});

test("the keyboard and the arrows go through the folder", async ({ page }) => {
  const isAt = (name: string, position: number) =>
    Promise.all([
      expect(
        page.getByRole("button", { name: `Select ${name}` }),
      ).toHaveAttribute("aria-current", "true"),
      expect(page.getByText(`${position} / ${files.length}`)).toBeVisible(),
    ]);
  await isAt(plain, 1);
  await expect(
    page.getByRole("button", { name: "Previous file" }),
  ).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await isAt(high, 2);
  await page.getByRole("button", { name: "Next file" }).click();
  await isAt(low, 3);
  await page.keyboard.press("ArrowLeft");
  await isAt(high, 2);
  await page.keyboard.press("End");
  await isAt(notes, files.length);
  await expect(page.getByRole("button", { name: "Next file" })).toBeDisabled();
  // It is not a photo, so it is shown with nothing to edit it with.
  await expect(page.getByText("Some notes")).toBeVisible();
  await expect(photo(page, notes)).toHaveCount(0);
  await page.keyboard.press("Home");
  await isAt(plain, 1);

  // The same keys on a slider move the slider, and nothing else.
  await select(page, high);
  await press(page, "Exposure", "Home", 2);
  await press(page, "Exposure", "ArrowLeft", 2);
  await expect(slider(page, "Exposure")).toHaveAttribute(
    "aria-valuenow",
    (await slider(page, "Exposure").getAttribute("aria-valuemin"))!,
  );
  await isAt(high, 2);
});

test("a photo opens full screen, edited", async ({ page }) => {
  await press(page, "Saturation", "Home");
  await photo(page, plain).dblclick();
  await expect(photo(page, plain)).toHaveCount(2);
  await expect(page).toHaveURL(/modal=fullscreen/);
  await expect
    .poll(async () => {
      const large = photo(page, plain).last();
      return large.evaluate((element) => {
        const context = (element as HTMLCanvasElement).getContext("2d")!;
        const { data } = context.getImageData(5, 5, 1, 1);
        return Math.max(...data.slice(0, 3)) - Math.min(...data.slice(0, 3));
      });
    })
    .toBeLessThan(2);
  await page.getByRole("dialog").getByRole("button", { name: "Next file" }).click();
  await expect(photo(page, high)).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(photo(page, high)).toHaveCount(1);
});
