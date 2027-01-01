import type { Locator, Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { Aspects } from "../../src/lib/crop/crop";
import { button } from "../testings/controls";
import {
  choose,
  colorsAt,
  enter,
  fixture,
  openFolder,
  photo,
  press,
  slider,
  versions,
} from "../testings/folder";

/** Cropping a photo and writing it to a file, as a user does. */

const { name, bytes } = fixture("_DSC0385.JPG");
const [width, height] = [584, 876];

const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
const grid = steps.flatMap((y) => steps.map((x) => [x, y] as const));
type Place = readonly [number, number];

/** The crop in the graph, and not in the tools or the versions. */
const cropStep = (page: Page) =>
  page.getByRole("list", { name: "Graph" }).getByRole("button", {
    ...{ name: "Crop", exact: true },
  });
const framing = (page: Page) => page.getByRole("combobox", { name: "Framing" });
const dimensions = (page: Page, w: number, h: number) =>
  expect(page.getByText(`${w} × ${h}`, { exact: true })).toBeVisible();

/** Scaling mixes neighbours a little differently. */
const alike = (a: readonly Color[], b: readonly Color[]) => {
  const off = a.flatMap((color, i) =>
    color.map((value, channel) => Math.abs(value - b[i]![channel]!)),
  );
  return off.reduce((sum, value) => sum + value, 0) / off.length < 8;
};

/** Wait for the photo to show what was elsewhere in it. */
const showsWhat = (page: Page, expected: readonly Color[]) =>
  expect
    .poll(async () => alike(await colorsAt(page, name, grid), expected))
    .toBe(true);

async function pull(frame: Locator, handle: string, dx: number, dy: number) {
  const { page, box } = {
    page: frame.page(),
    box: (await photo(frame.page(), name).boundingBox())!,
  };
  // The photo is drawn as large as fits in its box.
  const scale = Math.min(box.width / width, box.height / height);
  const at = (await frame
    .locator(`[data-handle="${handle}"]`)
    .evaluate((path) => {
      const shape = path as unknown as SVGGraphicsElement;
      const { x, y, width: w, height: h } = shape.getBBox();
      const middle = new DOMPoint(x + w / 2, y + h / 2);
      const on = middle.matrixTransform(shape.getScreenCTM()!);
      return [on.x, on.y];
    })) as [number, number];
  await page.mouse.move(...at);
  await page.mouse.down();
  await page.mouse.move(
    at[0] + dx * width * scale,
    at[1] + dy * height * scale,
    { steps: 5 },
  );
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await openFolder(page, [{ name, bytes }], "frame");
  await dimensions(page, width, height);
});

test("a corner cuts the photo, and history brings it back", async ({
  page,
}) => {
  const original = await colorsAt(page, name, grid);
  const kept = await colorsAt(
    page,
    name,
    grid.map(([x, y]): Place => [0.25 + x * 0.75, 0.5 + y * 0.5]),
  );
  const frame = page.getByRole("img", { name: "Crop frame" });
  // Nothing starts it: the frame comes with the first thing that is touched.
  await button(page, "More settings").click();
  await expect(frame).toBeVisible();
  await pull(frame, "top-left", 0.25, 0.5);
  // The mouse is on whole pixels of the screen, the crop is not.
  await expect
    .poll(async () =>
      Number(await slider(page, "Crop left").getAttribute("aria-valuenow")),
    )
    .toBeCloseTo(0.25, 1);
  // All of it is still there, to change the crop.
  await showsWhat(page, original);

  await page.keyboard.press("Escape");
  await expect(frame).toHaveCount(0);
  await showsWhat(page, kept);

  await expect(versions(page).first()).toContainText("Crop");
  // Its step brings the frame back, and all that was cut off with it.
  await cropStep(page).click();
  await expect(frame).toBeVisible();
  await showsWhat(page, original);
  await page.keyboard.press("Escape");
  await expect(frame).toHaveCount(0);
  await showsWhat(page, kept);
  await button(page, "Original").click();
  await showsWhat(page, original);
  await dimensions(page, width, height);
});

test("a crop needs no confirmation: what is done next is on what is left", async ({
  page,
}) => {
  const cut = await generated("a cut", fc.integer({ min: 5, max: 30 }));
  const frame = page.getByRole("img", { name: "Crop frame" });
  const isWhole = () =>
    photo(page, name).evaluate(
      (canvas, whole) =>
        canvas instanceof HTMLCanvasElement &&
        Math.abs(canvas.width / canvas.height - whole) < 0.01,
      width / height,
    );
  await button(page, "More settings").click();
  await press(page, "Crop left", "ArrowRight", cut);
  await dimensions(page, Math.round(width * (1 - cut / 100)), height);
  await expect(frame).toBeVisible();
  await expect.poll(isWhole).toBe(true);
  await expect(button(page, "Done")).toHaveCount(0);

  await enter(page, "Color");
  await press(page, "Exposure", "ArrowRight", 3);
  await expect(frame).toHaveCount(0);
  await expect.poll(isWhole).toBe(false);
  await cropStep(page).click();
  await expect(frame).toBeVisible();
  await expect.poll(isWhole).toBe(true);
  // Another step does the same as another edit.
  await page
    .getByRole("list", { name: "Graph" })
    .getByRole("button", { name: "Global", exact: true })
    .click();
  await expect(frame).toHaveCount(0);
  await expect.poll(isWhole).toBe(false);
});

test("turning and flipping do what they say", async ({ page }) => {
  const what = (from: (x: number, y: number) => Place) =>
    colorsAt(
      page,
      name,
      grid.map(([x, y]) => from(x, y)),
    );
  const [right, flipped, original] = [
    await what((x, y) => [y, 1 - x]),
    await what((x, y) => [1 - x, y]),
    await what((x, y) => [x, y]),
  ];
  await button(page, "Turn right").click();
  await dimensions(page, height, width);
  await showsWhat(page, right);
  await button(page, "Turn left").click();
  await showsWhat(page, original);
  await button(page, "Flip horizontally").click();
  await showsWhat(page, flipped);
  // Upside down and flipped is flipped top to bottom.
  await button(page, "Flip vertically").click();
  await button(page, "Turn right").click();
  await button(page, "Turn right").click();
  await showsWhat(page, original);
});

test("a shape is kept, and straightening leaves no empty corner", async ({
  page,
}) => {
  await choose(page, "Shape", "1:1");
  await dimensions(page, width, width);
  const frame = page.getByRole("img", { name: "Crop frame" });
  await pull(frame, "bottom-right", -0.25, -0.02);
  await expect
    .poll(async () => {
      const text = await page.getByText(/^\d+ × \d+$/).textContent();
      const [w, h] = text!.split(" × ").map(Number) as [number, number];
      return Math.abs(w - h) <= 1 && w < width;
    })
    .toBe(true);
  await expect(framing(page)).toHaveText("Custom");
  await choose(page, "Shape", "Free");
  await choose(page, "Framing", "Whole photo");
  await dimensions(page, width, height);

  await press(page, "Straighten", "End");
  await page.keyboard.press("Escape");
  // An empty corner would be see-through.
  await expect
    .poll(() =>
      photo(page, name).evaluate((element) => {
        const canvas = element as HTMLCanvasElement;
        const context = canvas.getContext("2d")!;
        const [w, h] = [canvas.width - 1, canvas.height - 1];
        const alphas = [
          [0, 0],
          [w, 0],
          [0, h],
          [w, h],
        ].map(([x, y]) => context.getImageData(x!, y!, 1, 1).data[3]);
        return { alphas, isSmaller: canvas.width < 584 };
      }),
    )
    .toEqual({ alphas: [255, 255, 255, 255], isSmaller: true });
});

test("every shape has the sides that it says", async ({ page }) => {
  const size = async () => {
    const text = await page.getByText(/^\d+ × \d+$/).textContent();
    return text!.split(" × ").map(Number) as [number, number];
  };
  for (const shape of Aspects) {
    if (shape === "Free") continue;
    await page.getByRole("combobox", { name: "Shape" }).click();
    await page.getByRole("option", { name: shape, exact: true }).click();
    const [across, down] =
      shape === "Original" ? [width, height] : shape.split(":").map(Number);
    await expect
      .poll(async () => {
        const [w, h] = await size();
        // Whole pixels are off by one at most, on either side.
        return Math.abs(w * down! - h * across!) <= across! + down!;
      }, shape)
      .toBe(true);
  }
});

test("the shapes are in the window, however low it is", async ({ page }) => {
  const field = page.getByRole("combobox", { name: "Shape" });
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 520, max: 1000 }),
      fc.constantFrom(...Aspects.filter((shape) => shape !== "Free")),
      async (height, shape) => {
        await page.setViewportSize({ width: 1280, height });
        await field.click();
        const list = page.getByRole("listbox");
        await expect(list).toBeInViewport({ ratio: 1 });
        await page.getByRole("option", { name: shape, exact: true }).click();
        await expect(field).toHaveText(shape);
      },
    ),
    { numRuns: 12 },
  );
});

test("each side can be cut by its slider", async ({ page }) => {
  await button(page, "More settings").click();
  for (const [side, w, h] of [
    ["Crop left", 0.9, 1],
    ["Crop right", 0.8, 1],
    ["Crop top", 0.8, 0.9],
    ["Crop bottom", 0.8, 0.8],
  ] as const) {
    await press(page, side, "ArrowRight", 10);
    await dimensions(page, Math.round(width * w), Math.round(height * h));
  }
  await expect(framing(page)).toHaveText("Custom");
  await choose(page, "Framing", "Whole photo");
  await dimensions(page, width, height);
  await expect(framing(page)).toHaveText("Whole photo");
});
