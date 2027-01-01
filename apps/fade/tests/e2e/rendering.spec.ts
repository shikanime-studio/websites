import type { Page } from "@playwright/test";
import type {
  Graph,
  LensPlugin,
  Overlay,
  ReshapeStroke,
  Spot,
  Stroke,
  View,
} from "@shikanime-studio/images";
import type { RafFixture } from "@shikanime-studio/images/testings/raf";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { buildRaf, XTrans } from "@shikanime-studio/images/testings/raf";
import * as fc from "fast-check";
import { LensTag } from "../../../../packages/images/src/codec/raf/raf-lens";
import {
  coverOf,
  piecesOf,
} from "../../../../packages/images/src/engine/passes/brush";
import {
  framingOf,
  photoUvOf,
} from "../../../../packages/images/src/engine/passes/framing";
import {
  correctionOf,
  unbend,
} from "../../../../packages/images/src/engine/passes/lens";
import { paramValues } from "../../../../packages/images/src/engine/plugin";
import {
  crop,
  frameCrop,
} from "../../../../packages/images/src/engine/plugins/crop";
import { lens } from "../../../../packages/images/src/engine/plugins/lens";

const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

const jpeg = readFileSync(new URL("./fixtures/_DSC0455.JPG", import.meta.url));

/**
 * A sensor that saw one orange, as an unlisted camera would record it. `light`
 * is how much of it arrived, by distance from the middle.
 */
function flatRaf(
  light: (distance: number) => number = () => 1,
  options: Partial<RafFixture> = {},
) {
  const [width, height] = [120, 96];
  const orange = [6000, 4000, 1500];
  const data = Uint16Array.from({ length: width * height }, (_, i) => {
    const [x, y] = [i % width, Math.floor(i / width)];
    const distance = Math.hypot(x - 59.5, y - 41.5) / Math.hypot(54, 36);
    const seen = orange[XTrans[(y % 6) * 6 + (x % 6)]!]!;
    return 1000 + Math.round(seen * light(distance));
  });
  return buildRaf({
    width,
    height,
    crop: { x: 6, y: 6, width: 108, height: 72 },
    data,
    pattern: XTrans,
    black: 1000,
    whiteBalance: [300, 300, 300],
    ...options,
  });
}

/** The same through a lens that keeps the light from the corners. */
const shadedRaf = () =>
  flatRaf((distance) => 1 - 0.5 * distance, {
    lens: [
      [LensTag.distortion, [0, 5000, 10_000, 0, 0]],
      [LensTag.fringe, [0, 5000, 10_000, 0, 0, 0, 0]],
      [LensTag.light, [0, 5000, 10_000, 750_000, 500_000]],
    ],
  });

const overlay = (
  modules: Overlay["modules"],
  mask: Overlay["mask"] = { kind: "all" },
): Overlay => ({ modules, mask, opacity: 1 });

const draw = (
  page: Page,
  bytes: Uint8Array,
  type: string,
  stacks: readonly Graph[],
  view?: View,
) =>
  page.evaluate(
    async ({ encoded, type, stacks, view }) => {
      const path = "/tests/testings/harness.ts";
      const { draw }: typeof import("../testings/harness") = await import(
        /* @vite-ignore */ path
      );
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      return draw(new File([bytes], "photo"), type, [...stacks], view);
    },
    { encoded: base64(bytes), type, stacks, view },
  );

interface Frame {
  width: number;
  height: number;
  data: number[];
}
const pixel = ({ width, data }: Frame, x: number, y: number) =>
  data.slice((y * width + x) * 4, (y * width + x) * 4 + 3);
const mean = ({ data }: Frame) =>
  data.reduce((sum, value) => sum + value, 0) / data.length;

/** A picture without loss. */
function bitmapFile(
  width: number,
  height: number,
  // No two pixels in a row are alike.
  valueAt = (x: number, y: number) => (x * 37 + y * 101 + x * y) % 200,
) {
  const row = Math.ceil((width * 3) / 4) * 4;
  const bytes = Buffer.alloc(54 + row * height);
  bytes.write("BM");
  bytes.writeUInt32LE(bytes.length, 2);
  bytes.writeUInt32LE(54, 10);
  bytes.writeUInt32LE(40, 14);
  bytes.writeInt32LE(width, 18);
  bytes.writeInt32LE(height, 22);
  bytes.writeUInt16LE(1, 26);
  bytes.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width * 3; x++) {
      bytes[54 + y * row + x] = valueAt(x, y);
    }
  }
  return bytes;
}

/**
 * Draws with the real worker and a real GPU device, which unit tests replace.
 * Skipped where the browser has none.
 */
test("photos of every format go through the same modules", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");

  const top = {
    kind: "linear",
    angle: 0,
    position: 0.5,
    softness: 0.1,
    inverted: false,
  } as const;
  const sorted = { pixelSort: { length: 1, low: 0, high: 1, vertical: 1 } };
  const photo = await draw(page, jpeg, "image/jpeg", [
    [],
    [overlay({ light: { exposure: 1 } }, top)],
    [overlay(sorted)],
    [overlay({ color: { saturation: -1 } }), overlay(sorted, top)],
  ]);
  test.skip(photo === null, "This browser has no WebGPU device");
  const frame = (drawn: typeof photo, index: number): Frame =>
    drawn!.frames[index]!;
  const [plain, lit] = [frame(photo, 0), frame(photo, 1)];
  const [columns, mixed] = [frame(photo, 2), frame(photo, 3)];

  // Exposure reaches the masked half and nothing below it.
  expect(pixel(lit, 40, 10)[1]).toBeGreaterThan(pixel(plain, 40, 10)[1]! + 10);
  expect(pixel(lit, 40, 110)).toEqual(pixel(plain, 40, 110));

  // Sorting moves pixels without changing them, darkest first.
  expect(mean(columns)).toBeCloseTo(mean(plain), 1);
  const green = [5, 60, 115].map((y) => pixel(columns, 40, y)[1]!);
  expect(green).toEqual([...green].sort((a, b) => a - b));

  // An effect works on what the overlays below it made.
  const [r, g, b] = pixel(mixed, 40, 10);
  expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThan(3);

  const raw = await draw(page, flatRaf(), "image/x-fujifilm-raf", [
    [],
    [overlay({ light: { exposure: -1 } })],
  ]);
  expect(raw!.size).toEqual([108, 72]);
  const [flat, darker] = [frame(raw, 0), frame(raw, 1)];
  const orange = pixel(flat, 50, 30);
  expect(orange[0]).toBeGreaterThan(orange[1]! + 20);
  expect(orange[1]).toBeGreaterThan(orange[2]! + 20);
  for (const [x, y] of [
    [0, 0],
    [107, 71],
    [33, 58],
  ] as const) {
    pixel(flat, x, y).forEach((value, channel) => {
      expect(Math.abs(value - orange[channel]!)).toBeLessThan(3);
    });
  }
  expect(mean(darker)).toBeLessThan(mean(flat));
});

test("a crop shows the same pixels, with masks where they were", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const size = { width: 80, height: 60 };
  const mask: Overlay["mask"] = {
    kind: "radial",
    ...{ x: 0.3, y: 0.4, size: 0.5, softness: 0.5, inverted: false },
  };
  const lit = overlay({ light: { exposure: 1 } }, mask);
  const cuts = [
    { left: 0, top: 0, right: 0, bottom: 0 },
    { left: 0.25, top: 0.05, right: 0.2, bottom: 0.25 },
  ];
  const crops = cuts.flatMap((cut) =>
    [0, 1].flatMap((mirrored) =>
      [0, 1, 2, 3].map((turns) => ({ ...cut, angle: 0, turns, mirrored })),
    ),
  );
  const drawn = await draw(page, bitmapFile(80, 60), "image/bmp", [
    [lit],
    ...crops.map((crop) => [overlay({ crop }), lit]),
  ]);
  test.skip(drawn === null, "This browser has no WebGPU device");
  const [whole, ...frames] = drawn!.frames as [Frame, ...Frame[]];
  frames.forEach((frame, index) => {
    const framing = frameCrop(size, crops[index]!);
    expect(framing.size).toEqual({ width: frame.width, height: frame.height });
    let worst = 0;
    for (let y = 0; y < frame.height; y++) {
      for (let x = 0; x < frame.width; x++) {
        const from = [(x + 0.5) / frame.width, (y + 0.5) / frame.height];
        const [column, row] = [framing.x, framing.y].map(([a, b], i) =>
          Math.floor(
            (a * (from[0]! - 0.5) + b * (from[1]! - 0.5) + framing.center[i]!) *
              [size.width, size.height][i]!,
          ),
        );
        const before = pixel(whole, column!, row!);
        pixel(frame, x, y).forEach((value, channel) => {
          worst = Math.max(worst, Math.abs(value - before[channel]!));
        });
      }
    }
    expect(worst).toBeLessThanOrEqual(1);
  });
});

test("detail and presence change what varies, and nothing that does not", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const looks: Array<Overlay["modules"]> = [
    { sharpen: { amount: 1 } },
    { noise: { brightness: 1, color: 1 } },
    { presence: { clarity: 1 } },
    { presence: { dehaze: 1 } },
  ];
  const stacks = [[], ...looks.map((modules) => [overlay(modules)])];
  const flat = await draw(
    page,
    bitmapFile(80, 60, () => 0),
    "image/bmp",
    stacks,
  );
  test.skip(flat === null, "This browser has no WebGPU device");
  const even = flat!.frames as Frame[];
  for (const { data } of even) expect(data).toEqual(even[0]!.data);

  // Gray stripes, with a little noise on them.
  const striped = await draw(
    page,
    bitmapFile(80, 60, (x, y) => {
      const pixel = Math.floor(x / 3);
      return (pixel % 40 < 20 ? 60 : 140) + ((pixel * 7 + y * 5) % 9);
    }),
    "image/bmp",
    stacks,
  );
  const [plain, sharp, clean, clear, hazeless] = striped!.frames as [
    ...[Frame, Frame, Frame, Frame, Frame],
  ];
  /** How different neighbours are inside of a stripe. */
  const roughness = (frame: Frame) => {
    let sum = 0;
    for (let y = 10; y < 50; y++) {
      for (let x = 5; x < 14; x++) {
        sum += Math.abs(pixel(frame, x, y)[1]! - pixel(frame, x + 1, y)[1]!);
      }
    }
    return sum;
  };
  const contrast = (frame: Frame) =>
    pixel(frame, 30, 30)[1]! - pixel(frame, 10, 30)[1]!;
  expect(roughness(sharp)).toBeGreaterThan(roughness(plain) * 1.3);
  expect(roughness(clean)).toBeLessThan(roughness(plain) / 2);
  expect(contrast(clean)).toBeGreaterThan(60);
  expect(roughness(clear)).toBeGreaterThan(roughness(plain));
  expect(mean(hazeless)).toBeLessThan(mean(plain) - 10);
});

test("grain is finer than the photo is large, and spares black and white", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const [width, height] = [900, 600];
  const grainy = (roughness: number) => [
    overlay({ grain: { amount: 1, size: 1, roughness } }),
  ];
  const stacks = [[], grainy(0), grainy(1)];
  // Black, a mid gray, and white, side by side.
  const file = bitmapFile(
    width,
    height,
    (x) => [0, 128, 255][Math.floor(x / width)]!,
  );
  const view = { scale: 1, left: 0, top: 0, width, height };
  const drawn = await draw(page, file, "image/bmp", stacks, view);
  test.skip(drawn === null, "This browser has no WebGPU device");
  const [plain, ...rest] = drawn!.frames as [Frame, ...Frame[]];
  for (const frame of rest) {
    const grays = Array.from({ length: 20000 }, (_, i) =>
      pixel(frame, 320 + (i % 250), 20 + ((i * 7) % 500)),
    );
    const values = grays.map(([value]) => value!);
    const average = values.reduce((sum, value) => sum + value) / values.length;
    expect(Math.abs(average - 128)).toBeLessThan(4);
    expect(Math.max(...values)).toBeGreaterThan(150);
    expect(Math.min(...values)).toBeLessThan(106);
    expect(grays.every(([r, g, b]) => r === g && g === b)).toBe(true);
    for (const x of [100, 800]) {
      expect(pixel(frame, x, 300)).toEqual(pixel(plain, x, 300));
    }
  }
});

/** The most that a color of the part differs from the same place in `whole`. */
function worstOf(part: Frame, whole: Frame, left: number, top: number) {
  let worst = 0;
  for (let y = 0; y < part.height; y++) {
    for (let x = 0; x < part.width; x++) {
      const same = pixel(whole, left + x, top + y);
      pixel(part, x, y).forEach((value, channel) => {
        worst = Math.max(worst, Math.abs(value - same[channel]!));
      });
    }
  }
  return worst;
}

test("a part of a photo is the same as it is in the whole", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const mask: Overlay["mask"] = {
    kind: "radial",
    ...{ x: 0.4, y: 0.6, size: 0.5, softness: 0.5, inverted: false },
  };
  const looks: Array<Overlay["modules"]> = [
    { light: { exposure: 1 } },
    { vignette: { amount: -1, size: 0.3 } },
    { sharpen: { amount: 1, radius: 2 } },
    { noise: { brightness: 1, color: 1 } },
    { presence: { clarity: 1, dehaze: 0.5 } },
    { pixelSort: { length: 0.4, low: 0.1, high: 0.9 } },
    { pixelSort: { length: 1, vertical: 1 } },
    { crop: { left: 0.1, right: 0.05, turns: 1 }, sharpen: { amount: 1 } },
    { noise: { brightness: 1 }, sharpen: { amount: 1 } },
    { grain: { amount: 1, size: 1 }, crop: { left: 0.1 } },
    { lens: { distortion: 1, shade: 1, red: 1 }, crop: { left: 0.1 } },
  ];
  // What covers a spot may be out of view.
  const spots = [
    { x: 0.3, y: 0.45, fromX: 0.8, fromY: 0.7, size: 0.1, clone: false },
  ];
  const stacks = looks.map((modules) => [{ ...overlay(modules, mask), spots }]);
  const file = bitmapFile(120, 90);
  const whole = await draw(page, file, "image/bmp", stacks);
  test.skip(whole === null, "This browser has no WebGPU device");
  for (const view of [
    { scale: 1, left: 23, top: 31, width: 30, height: 20 },
    { scale: 1, left: 0, top: 60, width: 41, height: 30 },
  ]) {
    const part = await draw(page, file, "image/bmp", stacks, view);
    part!.frames.forEach((frame: Frame, index: number) => {
      expect([frame.width, frame.height]).toEqual([view.width, view.height]);
      const worst = worstOf(frame, whole!.frames[index]!, view.left, view.top);
      expect(worst, JSON.stringify(looks[index])).toBeLessThanOrEqual(1);
    });
  }

  // Large enough for clarity to compare areas of several pixels.
  const [width, height] = [600, 400];
  const large = bitmapFile(width, height, (x, y) =>
    Math.floor(120 + 60 * Math.sin(x / 90) * Math.cos(y / 25) + (x % 7) * 5),
  );
  const looked = [[overlay({ presence: { clarity: 1, dehaze: 0.5 } })]];
  const drawView = async (view: View) =>
    (await draw(page, large, "image/bmp", looked, view))!.frames[0] as Frame;
  const all = await drawView({ scale: 1, left: 0, top: 0, width, height });
  const some = { scale: 1, left: 217, top: 131, width: 90, height: 70 };
  const part = await drawView(some);
  expect(worstOf(part, all, some.left, some.top)).toBeLessThanOrEqual(1);
});

test("a lens is corrected: lines straight, colors together, corners lit", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const [width, height] = [600, 400];
  const settings = { distortion: 0.8, shade: 0.7, red: 0.9, blue: -0.6 };
  const model = (lens as LensPlugin).lens(
    undefined,
    paramValues(lens, { [lens.id]: settings }),
  );
  const correction = correctionOf(model, { width, height })!;
  const linear = (value: number) => ((value / 255 + 0.055) / 1.055) ** 2.4;
  const encoded = (value: number) => (1.055 * value ** (1 / 2.4) - 0.055) * 255;
  const scene = (across: number) => 130 + 60 * Math.sin(across * 25);

  // What this lens makes of gray upright bands.
  const taken = bitmapFile(width, height, (at, row) => {
    const [x, y] = [Math.floor(at / 3), height - 1 - row];
    const from = [(x + 0.5) / width - 0.5, (y + 0.5) / height - 0.5] as const;
    const distance = Math.hypot(
      from[0] * correction.shape[0],
      from[1] * correction.shape[1],
    );
    const landed = 1 + [model.blue, () => 0, model.red][at % 3]!(distance);
    const [across] = unbend(correction, [
      from[0] / landed + 0.5,
      from[1] / landed + 0.5,
    ]);
    const light = model.light(distance);
    return Math.round(encoded(linear(scene(across)) * light));
  });
  const full = { scale: 1, left: 0, top: 0, width, height };
  const drawn = await draw(
    page,
    taken,
    "image/bmp",
    [[], [overlay({ lens: settings })]],
    full,
  );
  test.skip(drawn === null, "This browser has no WebGPU device");
  /** The most a color is off, but for the very edge, where a color runs out. */
  const worst = ({ data }: Frame) => {
    let most = 0;
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const expected = scene((x + 0.5) / width);
        for (let channel = 0; channel < 3; channel++) {
          const value = data[(y * width + x) * 4 + channel]!;
          most = Math.max(most, Math.abs(value - expected));
        }
      }
    }
    return most;
  };
  expect(worst(drawn!.frames[0]!)).toBeGreaterThan(40);
  expect(worst(drawn!.frames[1]!)).toBeLessThan(5);
});

test("a RAF is corrected by what the camera says of its lens", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const drawn = await draw(page, shadedRaf(), "image/x-fujifilm-raf", [
    [],
    [overlay({ lens: { profile: 0 } })],
  ]);
  test.skip(drawn === null, "This browser has no WebGPU device");
  const [corrected, bare] = drawn!.frames as [Frame, Frame];
  const middle = pixel(corrected, 54, 36);
  const corner = pixel(corrected, 1, 1);
  middle.forEach((value, i) => {
    expect(Math.abs(value - corner[i]!)).toBeLessThan(4);
    expect(Math.abs(value - pixel(bare, 54, 36)[i]!)).toBeLessThan(2);
    expect(pixel(bare, 1, 1)[i]!).toBeLessThan(value - 10);
  });
});

test("a brush covers what its strokes say, also when they grow", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const [width, height] = [80, 60];
  const paint = { erase: false, size: 0.2, softness: 0.6 };
  const strokes: Stroke[] = [
    { ...paint, points: [0.2, 0.3, 0.5, 0.4, 0.8, 0.8] },
    { ...paint, erase: true, size: 0.15, points: [0.5, 0.1, 0.5, 0.9] },
    { ...paint, softness: 0, size: 0.1, points: [0.9, 0.2] },
  ];
  const first = strokes[0]!;
  const grown: Stroke[][] = [
    [],
    [{ ...first, points: first.points.slice(0, 2) }],
    [{ ...first, points: first.points.slice(0, 4) }],
    [first],
    strokes.slice(0, 2),
    strokes,
    // Undone, so it has to start over.
    strokes.slice(0, 1),
  ];
  const light = { light: { exposure: 2 } };
  const masks = grown.map((strokes) => ({
    ...{ kind: "brush" as const, strokes },
    inverted: false,
  }));
  const drawn = await draw(
    page,
    bitmapFile(width, height, () => 90),
    "image/bmp",
    [
      [],
      [overlay(light)],
      ...masks.map((mask) => [overlay(light, mask)]),
      // Two at once, on layers of their own.
      [overlay({}, masks[1]), overlay(light, masks[5])],
    ],
  );
  test.skip(drawn === null, "This browser has no WebGPU device");
  const [plain, lit, ...frames] = drawn!.frames as [Frame, Frame, ...Frame[]];
  const [from, to] = [pixel(plain, 0, 0)[0]!, pixel(lit, 0, 0)[0]!];
  expect(to).toBeGreaterThan(from + 40);

  const covered = (list: readonly Stroke[], x: number, y: number) => {
    const points = [(x + 0.5) / width, (y + 0.5) / height];
    const at = piecesOf({ ...first, points }, width / height)[0]!.start;
    return list.reduce((below, one) => {
      const covers = piecesOf(one, width / height).map((it) => coverOf(it, at));
      const most = Math.max(...covers);
      return one.erase ? Math.min(below, 1 - most) : Math.max(below, most);
    }, 0);
  };
  frames.forEach((frame, index) => {
    const list = grown[index] ?? strokes;
    let worst = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const expected = from + (to - from) * covered(list, x, y);
        const found = pixel(frame, x, y)[0]!;
        worst = Math.max(worst, Math.abs(found - expected));
      }
    }
    expect(worst, `frame ${index}`).toBeLessThanOrEqual(2);
  });
});

test("a spot is covered, with colors that meet those around it", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const [width, height] = [120, 90];
  const slope = (x: number) => 60 + Math.floor(x / 3) * 0.8;
  const [left, top] = [40, 45];
  const isBlemish = (x: number, y: number) =>
    Math.hypot(Math.floor(x / 3) - left, y - top) < 4;
  // Rows are stored from the bottom, which this photo looks the same from.
  const file = bitmapFile(width, height, (x, y) =>
    isBlemish(x, y) ? 5 : Math.round(slope(x)),
  );
  const spot: Spot = {
    ...{ x: (left + 0.5) / width, y: 0.5, fromX: 0.75, fromY: 0.5 },
    ...{ size: 0.12, clone: false },
  };
  const heal = (spots: Spot[], modules: Overlay["modules"] = {}) => [
    { ...overlay(modules), spots },
  ];
  const turned = { crop: { turns: 1, mirrored: 1 } };
  const drawn = await draw(page, file, "image/bmp", [
    [],
    heal([spot]),
    heal([{ ...spot, clone: true }]),
    [overlay(turned)],
    heal([spot], turned),
  ]);
  test.skip(drawn === null, "This browser has no WebGPU device");
  const [plain, healed, copied, plainTurned, healedTurned] = drawn!.frames as [
    Frame,
    Frame,
    Frame,
    Frame,
    Frame,
  ];
  let worst = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const expected = Math.round(slope(x * 3));
      worst = Math.max(worst, Math.abs(pixel(healed, x, y)[0]! - expected));
    }
  }
  expect(pixel(plain, left, top)[0]).toBe(5);
  expect(worst).toBeLessThanOrEqual(3);
  // As it is there, which is lighter than around the spot.
  const source = pixel(plain, 90, top)[0]!;
  expect(Math.abs(pixel(copied, left, top)[0]! - source)).toBeLessThan(2);
  expect(source).toBeGreaterThan(pixel(healed, left, top)[0]! + 30);

  const darkest = ({ data }: Frame) =>
    Math.min(...data.filter((_, i) => i % 4 === 0));
  expect(darkest(plainTurned)).toBe(5);
  expect(darkest(healedTurned)).toBeGreaterThan(50);
});

test("a wire is covered along all of it, also through a lens", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const [width, height] = [120, 90];
  /** A wire that hangs, in a sky that is lighter to the right. */
  const wireAt = (x: number) => 45 + 12 * Math.sin(x / 20);
  const sky = (x: number) => 80 + x * 0.6;
  const file = bitmapFile(width, height, (at, row) => {
    const [x, y] = [Math.floor(at / 3), height - 1 - row];
    return Math.abs(y - wireAt(x)) < 1.5 ? 5 : Math.round(sky(x));
  });
  const places = Array.from({ length: 21 }, (_, i) => 10 + i * 5).map(
    (x) => [(x + 0.5) / width, (wireAt(x) + 0.5) / height] as const,
  );
  const [x, y] = places[0]!;
  const spot: Spot = {
    ...{ x, y, fromX: x, fromY: y + 0.2, size: 0.06, clone: false },
    path: places.slice(1).flatMap((at) => [at[0] - x, at[1] - y]),
  };
  const bent = { lens: { distortion: 1 }, crop: { turns: 1 } };
  const full = { scale: 1, left: 0, top: 0, width, height };
  const drawn = await draw(
    page,
    file,
    "image/bmp",
    [[], [{ ...overlay({}), spots: [spot] }]],
    full,
  );
  test.skip(drawn === null, "This browser has no WebGPU device");
  const [plain, healed] = drawn!.frames as [Frame, Frame];
  let worst = 0;
  for (let column = 12; column < 108; column++) {
    const at = Math.round(wireAt(column));
    expect(pixel(plain, column, at)[0]).toBe(5);
    for (let row = 0; row < height; row++) {
      const off = pixel(healed, column, row)[0]! - sky(column);
      worst = Math.max(worst, Math.abs(off));
    }
  }
  expect(worst).toBeLessThan(5);

  const turned = await draw(page, file, "image/bmp", [
    [overlay(bent)],
    [{ ...overlay(bent), spots: [spot] }],
  ]);
  const [wired, clean] = turned!.frames as [Frame, Frame];
  /** The darkest of the middle of the frame, where all of the wire is healed. */
  const darkest = (frame: Frame) => {
    let least = 255;
    for (let row = 20; row < frame.height - 20; row++) {
      for (let column = 0; column < frame.width; column++) {
        least = Math.min(least, pixel(frame, column, row)[0]!);
      }
    }
    return least;
  };
  expect(darkest(wired)).toBeLessThan(20);
  expect(darkest(clean)).toBeGreaterThan(75);
});

test("a photo is bent by strokes, and masks stay on what they cover", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const [width, height] = [120, 90];
  // Lighter to the right, so that a color says where it is from.
  const file = bitmapFile(width, height, (at) => 40 + Math.floor(at / 3));
  const reshape: ReshapeStroke[] = [
    ...[
      { kind: "push", points: [0.35, 0.5, 0.6, 0.45] } as const,
      { kind: "grow", points: [0.7, 0.4] } as const,
      { kind: "shrink", points: [0.2, 0.7] } as const,
    ].map((stroke) => ({ ...stroke, size: 0.3, strength: 1 })),
  ];
  const dark = {
    ...overlay(
      { light: { exposure: -2 } },
      {
        ...{ kind: "radial", x: 0.4, y: 0.5, size: 0.2 },
        ...{ softness: 0, inverted: false },
      },
    ),
  };
  const turned = { crop: { turns: 1, left: 0.1 }, lens: { distortion: 0.5 } };
  const looks = [
    { modules: {}, view: undefined },
    { modules: turned, view: undefined },
    {
      modules: {},
      view: { scale: 1, left: 40, top: 20, width: 50, height: 40 },
    },
  ];
  for (const { modules, view } of looks) {
    const base = { ...overlay(modules), reshape };
    const drawn = await draw(
      ...[page, file, "image/bmp"],
      [[base], [base, dark]],
      view,
    );
    test.skip(drawn === null, "This browser has no WebGPU device");
    const [bent, masked] = drawn!.frames as [Frame, Frame];
    const framing = framingOf([base], [crop, lens], { width, height });
    const part = view ?? { left: 0, top: 0, ...framing.size };
    let worst = 0;
    let [inside, moved] = [0, 0];
    for (let y = 0; y < bent.height; y++) {
      for (let x = 0; x < bent.width; x++) {
        const at = [
          (part.left + ((x + 0.5) * part.width) / bent.width) /
            framing.size.width,
          (part.top + ((y + 0.5) * part.height) / bent.height) /
            framing.size.height,
        ] as const;
        const [u, v] = photoUvOf(framing, at);
        const value = pixel(bent, x, y)[0]!;
        const expected = 40 + Math.min(Math.max(u * width - 0.5, 0), width - 1);
        worst = Math.max(worst, Math.abs(value - expected));
        moved = Math.max(moved, Math.abs(expected - 40 - x));
        const away = Math.hypot((u - 0.4) * (width / height), v - 0.5);
        // Not where the edge of the mask goes through a pixel.
        if (Math.abs(away - 0.2) < 0.03) continue;
        const isDark = pixel(masked, x, y)[0]! < value * 0.8;
        expect(isDark, `${x}, ${y}`).toBe(away < 0.2);
        inside += Number(isDark);
      }
    }
    expect(worst).toBeLessThan(2);
    expect(moved).toBeGreaterThan(5);
    expect(inside).toBeGreaterThan(100);
  }
});

test("branches start from the same picture, and are blended", async ({
  page,
}) => {
  await page.goto("/");
  const photo = bitmapFile(60, 40);
  const lit = overlay({ light: { exposure: 0.6 } });
  const dim = overlay(
    { light: { exposure: -0.6 } },
    {
      ...{ kind: "linear", angle: 0, position: 0.5 },
      ...{ softness: 0.5, inverted: false },
    },
  );
  const sharp = overlay({ sharpen: { amount: 1 } });
  const split = (
    blend: "add" | "mix" | "lighten" | "darken",
    ...branches: Graph[]
  ) => ({ branches, blend, opacity: 1 });
  const graphs: Graph[] = [
    [],
    [lit],
    [dim],
    [sharp, dim],
    [split("add", [lit], [])],
    [split("add", [], [sharp, dim])],
    [split("mix", [lit], [])],
    [split("lighten", [lit], [dim])],
    [split("darken", [lit], [dim])],
    [split("add", [split("add", [lit], [])], []), dim],
    [lit, dim],
    [{ ...split("add", [lit], [dim]), opacity: 0 }],
  ];
  const result = await draw(page, photo, "image/bmp", graphs);
  test.skip(result === null, "No WebGPU here");
  const [plain, onlyLit, onlyDim, passes, ...rest] = result!.frames;
  const [added, addedPasses, mixed, light, dark, nested, chain, off] = rest;

  /** The most that any value is off by. */
  const differ = (a: Frame, expected: (i: number) => number) =>
    a.data.reduce(
      (most, value, i) => Math.max(most, Math.abs(value - expected(i))),
      0,
    );
  expect(differ(onlyLit!, (i) => plain!.data[i]!)).toBeGreaterThan(10);
  expect(differ(passes!, (i) => onlyDim!.data[i]!)).toBeGreaterThan(10);

  expect(differ(added!, (i) => onlyLit!.data[i]!)).toBeLessThanOrEqual(1);
  expect(differ(addedPasses!, (i) => passes!.data[i]!)).toBeLessThanOrEqual(1);
  expect(differ(nested!, (i) => chain!.data[i]!)).toBeLessThanOrEqual(1);
  expect(differ(off!, (i) => plain!.data[i]!)).toBe(0);
  const pair = (i: number) => [onlyLit!.data[i]!, onlyDim!.data[i]!] as const;
  expect(differ(light!, (i) => Math.max(...pair(i)))).toBeLessThanOrEqual(1);
  expect(differ(dark!, (i) => Math.min(...pair(i)))).toBeLessThanOrEqual(1);
  // Where nothing was clamped, which happens after the blend.
  const half = (i: number) =>
    onlyLit!.data[i]! === 255
      ? mixed!.data[i]!
      : (plain!.data[i]! + onlyLit!.data[i]!) / 2;
  expect(differ(mixed!, half)).toBeLessThanOrEqual(1);

  // A part of it is the same as in the whole.
  const view = { scale: 1, left: 10, top: 5, width: 20, height: 12 };
  const graph = [split("mix", [sharp], [lit])];
  const [whole, part] = await Promise.all([
    draw(page, photo, "image/bmp", [graph]),
    draw(page, photo, "image/bmp", [graph], view),
  ]);
  const [all, cut] = [whole!.frames[0]!, part!.frames[0]!];
  for (const [x, y] of [
    [0, 0],
    [19, 0],
    [7, 6],
    [19, 11],
  ] as const) {
    pixel(cut, x, y).forEach((value, i) =>
      expect(
        Math.abs(value - pixel(all, x + 10, y + 5)[i]!),
      ).toBeLessThanOrEqual(1),
    );
  }
});

test("what is remembered of a photo looks like one that is drawn anew", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const mask: Overlay["mask"] = {
    kind: "radial",
    ...{ x: 0.4, y: 0.6, size: 0.5, softness: 0.5, inverted: false },
  };
  const spots = [
    { x: 0.3, y: 0.45, fromX: 0.8, fromY: 0.7, size: 0.1, clone: false },
  ];
  const amounts = await generated(
    "amounts of a drag",
    fc.uniqueArray(
      fc.integer({ min: 1, max: 10 }).map((amount) => amount / 10),
      { minLength: 3, maxLength: 3 },
    ),
  );
  const base = overlay({ light: { exposure: 0.4 }, noise: { brightness: 1 } });
  const local = overlay({ color: { saturation: 0.5 } }, mask);
  const sharp = (amount: number) =>
    overlay({ presence: { clarity: 0.5 }, sharpen: { amount } }, mask);
  /** One slider after the other, as they are dragged. */
  const drags: Array<(amount: number) => Graph> = [
    (amount) => [base, local, sharp(amount)],
    (amount) => [base, { ...local, opacity: amount }, sharp(1)],
    (amount) => [
      overlay({ light: { exposure: amount }, noise: { brightness: 1 } }),
      ...[local, sharp(1)],
    ],
    (amount) => [
      base,
      {
        branches: [[sharp(amount)], [local], []],
        ...{ blend: "mix", opacity: 0.8 },
      },
    ],
    (amount) => [{ ...base, spots }, local, sharp(amount)],
    // Colors alone, which are otherwise drawn in one go.
    (amount) => [
      ...[overlay({ light: { exposure: 0.4 } }), local, local],
      overlay({ color: { temperature: amount } }, mask),
    ],
    (amount) => [overlay({ crop: { left: amount / 4 } }), base, local],
  ];
  const graphs = drags.flatMap((drag) => amounts.map(drag));
  const file = bitmapFile(120, 90);
  for (const view of [
    undefined,
    { scale: 1, left: 23, top: 31, width: 30, height: 20 },
  ]) {
    const session = await draw(page, file, "image/bmp", graphs, view);
    test.skip(session === null, "This browser has no WebGPU device");
    for (const [index, graph] of graphs.entries()) {
      // By then, a drag goes on from what was kept.
      if (index % amounts.length !== amounts.length - 1) continue;
      const anew = await draw(page, file, "image/bmp", [graph], view);
      const [frame] = anew!.frames as [Frame];
      const kept: Frame = session!.frames[index]!;
      expect([kept.width, kept.height]).toEqual([frame.width, frame.height]);
      expect(worstOf(kept, frame, 0, 0), `${index}`).toBe(0);
    }
  }
});
