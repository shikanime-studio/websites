import type { BrowserContext, Page } from "@playwright/test";
import type { Color } from "../testings/folder";
import type { PictureMaker, Sent } from "../testings/provider";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { takeModel } from "../testings/browser-model";
import { bitmapFile } from "../testings/chart";
import {
  addStep,
  colorsAt,
  enter,
  openFolder,
  photo,
  press,
  slider,
} from "../testings/folder";
import { FillPrice, playSignIn } from "../testings/provider";

/** Filling a painted part with what a model makes, which the test plays. */

const wall = bitmapFile("wall.bmp", 600, 400, (x, y) => [
  90 + Math.round(x / 10),
  100,
  120 - Math.round(y / 10),
]);
const { name } = wall;

const words = fc.stringMatching(/^[a-z]{4,9}( [a-z]{4,9}){1,3}$/);
const keys = fc
  .stringMatching(/^[0-9a-f]{64}$/)
  .map((text) => `sk-or-v1-${text}`);
const codes = fc.stringMatching(/^[\w-]{20,40}$/);

const Painted = [[0.5, 0.5] as const];
const Others = [
  ...[0.05, 0.95].flatMap((y) => [0.05, 0.95].map((x) => [x, y] as const)),
  // Sent along, and not painted.
  [0.5, 0.75] as const,
];
const on = async (page: Page) => (await colorsAt(page, name, Painted))[0]!;
const off = (page: Page) => colorsAt(page, name, Others);
const isGreen = ([r, g, b]: Color) => g > Math.max(r, b) + 60;

/** Green where the mask is white, and all else a little darker, as models do. */
const paintsGreen =
  (page: Page): PictureMaker =>
  async (body) => {
    const asked: {
      input_references: Array<{ image_url: { url: string } }>;
    } = JSON.parse(body);
    const png = await page.evaluate(
      async (addresses) => {
        const [shown, mask] = await Promise.all(
          addresses.map(async (address) =>
            createImageBitmap(await (await fetch(address)).blob()),
          ),
        );
        const { width, height } = shown!;
        const canvas = document.createElement("canvas");
        Object.assign(canvas, { width, height });
        const context = canvas.getContext("2d")!;
        const pixelsOf = (bitmap: ImageBitmap) => {
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, width, height);
        };
        const { data: isPainted } = pixelsOf(mask!);
        const made = pixelsOf(shown!);
        for (let at = 0; at < made.data.length; at += 4) {
          const color =
            isPainted[at]! > 127
              ? [20, 180, 40]
              : [0, 1, 2].map((channel) => made.data[at + channel]! - 12);
          made.data.set(color, at);
        }
        context.putImageData(made, 0, 0);
        return canvas.toDataURL("image/png").split(",")[1]!;
      },
      asked.input_references.map(({ image_url: { url } }) => url),
    );
    return { status: 200, png };
  };

/** The provider, with a page of its own to make pictures in. */
async function play(context: BrowserContext, make?: PictureMaker) {
  await takeModel(context);
  const [key, code] = await generated("Fill", fc.tuple(keys, codes));
  const studio = await context.newPage();
  const sent = await playSignIn(context, "OpenRouter", {
    ...{ key, code, answers: [] },
    pictures: {
      names: ["Quick brush", "Fine brush"],
      make: make ?? paintsGreen(studio),
    },
  });
  return { key, sent };
}

const fill = (page: Page) =>
  page.locator("form").getByRole("button", { name: "Fill", exact: true });

/** In the settings, where the greyed tool leads. */
const signIn = async (page: Page) => {
  await expect(fill(page)).toBeDisabled();
  await page.getByRole("link", { name: "Set up in the settings" }).click();
  const opened = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Sign in with OpenRouter" }).click();
  const other = await opened;
  if (!other.isClosed()) await other.waitForEvent("close");
  await page.goBack();
};

async function paint(page: Page) {
  const box = (await photo(page, name).boundingBox())!;
  const at = (x: number) =>
    [box.x + x * box.width, box.y + box.height / 2] as const;
  await page.mouse.move(...at(0.42));
  await page.mouse.down();
  await page.mouse.move(...at(0.5), { steps: 5 });
  await page.mouse.move(...at(0.58), { steps: 5 });
  await page.mouse.up();
}

const wanted = (page: Page) =>
  page.getByRole("textbox", { name: "What should be there" });
const picturesAsked = (sent: readonly Sent[]) =>
  sent.filter(({ body }) => body.includes("input_references"));

test("a painted part is filled, and stays under all other edits", async ({
  page,
  context,
}) => {
  const { key, sent } = await play(context);
  await openFolder(page, [wall], "effects");
  const before = { on: await on(page), off: await off(page) };
  await addStep(page, "Fill");
  await signIn(page);
  await expect(page.getByText(/only to companies that keep/)).toBeVisible();
  await expect(page.getByText(`About $${FillPrice} each`)).toBeVisible();

  await expect(fill(page)).toBeDisabled();
  await expect(page.getByText("Paint over what to replace")).toBeVisible();
  await paint(page);
  await expect(fill(page)).toBeEnabled();
  expect(picturesAsked(sent)).toEqual([]);

  const text = await generated("Wanted", words);
  await wanted(page).fill(text);
  await fill(page).click();
  await expect(page.getByText(`This one cost $${FillPrice}.`)).toBeVisible();
  await expect.poll(async () => isGreen(await on(page))).toBe(true);
  expect(await off(page)).toEqual(before.off);

  await test.step("only what was needed was sent", () => {
    const [asked, ...more] = picturesAsked(sent);
    expect(more).toEqual([]);
    expect(JSON.parse(asked!.body)).toMatchObject({
      ...{ model: "some/quick-brush", resolution: "1K" },
      prompt: expect.stringContaining(text),
      provider: { zdr: true, data_collection: "deny" },
    });
    for (const secret of [key, name]) expect(asked!.body).not.toContain(secret);
  });

  await test.step("light on the whole photo is on the fill too", async () => {
    const [, green] = await on(page);
    await page.getByRole("button", { name: "Global", exact: true }).click();
    await enter(page, "Color");
    await press(page, "Exposure", "End");
    await expect.poll(async () => (await on(page))[1]).toBeGreaterThan(green);
    await slider(page, "Exposure").dblclick();
  });

  await test.step("it is there after a visit, and can be taken away", async () => {
    await page.reload();
    await expect(photo(page, name)).toBeVisible();
    await expect.poll(async () => isGreen(await on(page))).toBe(true);
    await enter(page, "Effects");
    await page
      .getByRole("list", { name: "Graph" })
      .getByRole("button", { name: "Fill 1", exact: true })
      .click();
    await page.getByRole("button", { name: "Take the fill away" }).click();
    await expect.poll(async () => isGreen(await on(page))).toBe(false);
  });
});

test("what goes wrong is told, and nothing changes", async ({
  page,
  context,
}) => {
  const troubles = [
    [402, "wants credit first"],
    [404, "Choose another one"],
    [429, "limit of the key is reached"],
  ] as const;
  let at = 0;
  await play(context, () => Promise.resolve({ status: troubles[at]![0] }));
  await openFolder(page, [wall], "effects");
  const before = await on(page);
  await addStep(page, "Fill");
  await signIn(page);
  await paint(page);
  for (const [index, [, told]] of troubles.entries()) {
    at = index;
    await fill(page).click();
    await expect(page.getByText(told).first()).toBeVisible();
  }
  await expect(
    page.getByRole("button", { name: "Take the fill away" }),
  ).toBeHidden();
  await page.getByRole("button", { name: "Original", exact: true }).click();
  await expect.poll(() => on(page)).toEqual(before);
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });

  test("a part is painted and filled with a thumb", async ({
    page,
    context,
  }) => {
    const { sent } = await play(context);
    await openFolder(page, [wall], "effects");
    await addStep(page, "Fill");
    await signIn(page);
    await expect(slider(page, "Brush size")).toBeVisible();
    await paint(page);
    // Without words, what is there goes.
    await fill(page).tap();
    await expect.poll(async () => isGreen(await on(page))).toBe(true);
    expect(picturesAsked(sent)).toHaveLength(1);
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(width).toBe(390);
  });
});
