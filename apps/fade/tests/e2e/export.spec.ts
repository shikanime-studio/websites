import type { Locator, Page } from "@playwright/test";
import type { Buffer } from "node:buffer";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import { readLayers } from "../../../../packages/images/src/output/photoshop-fixture";
import { readTiff } from "../../../../packages/images/src/output/tiff-fixture";
import { bitmapFile } from "./chart";
import {
  addStep,
  choose,
  colorsAt,
  enter,
  fixture,
  list,
  openFolder,
  openOnPhone,
  photo,
  press,
  slider,
  versions,
  withChosen,
} from "./folder";

/** Exporting a photo, and what is in the file. */

const { name, bytes } = fixture("_DSC0385.JPG");
const middle = [
  [0.3, 0.3],
  [0.5, 0.5],
  [0.7, 0.6],
] as const;

/** Answer the picker with a file in the browser's own storage. */
const preparePicker = (page: Page) =>
  page.evaluate(() => {
    (window as any).showSaveFilePicker = async ({
      suggestedName,
    }: {
      suggestedName: string;
    }) => {
      const root = await navigator.storage.getDirectory();
      return root.getFileHandle(suggestedName, { create: true });
    };
  });

/** Opens what was written, as another program would. */
const readExport = (page: Page, file: string) =>
  page.evaluate(
    async ({ file, middle }) => {
      const root = await navigator.storage.getDirectory();
      const written = await (await root.getFileHandle(file)).getFile();
      const bitmap = await createImageBitmap(written);
      const { width, height } = bitmap;
      const context = new OffscreenCanvas(width, height).getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const path = "/@id/@shikanime-studio/images";
      const { readExif }: typeof import("@shikanime-studio/images") =
        await import(/* @vite-ignore */ path);
      const effect = "/@id/effect";
      const { Effect }: typeof import("effect") = await import(
        /* @vite-ignore */ effect
      );
      const tags = await Effect.runPromise(
        readExif({ file: written, mimeType: "image/jpeg" }),
      );
      const start = new Uint8Array(await written.slice(0, 12).arrayBuffer());
      return {
        ...{ width, height, start: [...start] },
        tags: tags.map(({ tagId, value }) => [tagId, value]),
        colors: middle.map(([x, y]) => [
          ...context
            .getImageData(Math.floor(x * width), Math.floor(y * height), 1, 1)
            .data.slice(0, 3),
        ]),
      };
    },
    { file, middle },
  );

/** How much of it, once a way to make it smaller is chosen. */
const setSize = async (page: Page, way: string, to: string) => {
  const field = page.getByRole("spinbutton", { name: way });
  await field.fill(to);
  await field.press("Enter");
};

const openExport = async (page: Page) => {
  await enter(page, "Export");
  return page.getByRole("group", { name: "Export tools" });
};

/** What is said of an export, which only shows when a photo failed. */
const resultOf = (tools: Locator) =>
  tools.getByRole("status", { name: "Export result" });

test.beforeEach(async ({ page }) => {
  await openFolder(page, [{ name, bytes }]);
  await preparePicker(page);
});

test("a photo is exported at full size, with its edits and camera", async ({
  page,
}) => {
  const before = await colorsAt(page, name, middle);
  await press(page, "Saturation", "Home");
  await enter(page, "Frame");
  await page.getByRole("button", { name: "Turn right", exact: true }).click();
  await expect
    .poll(() =>
      photo(page, name).evaluate(
        (element) =>
          (element as HTMLCanvasElement).width >
          (element as HTMLCanvasElement).height,
      ),
    )
    .toBe(true);
  await expect(versions(page)).not.toHaveCount(1);
  const shown = await colorsAt(page, name, middle);
  expect(shown).not.toEqual(before);

  const tools = await openExport(page);
  await expect(tools.getByText("876 × 584 pixels")).toBeVisible();
  await tools.getByRole("button", { name: "Export photo" }).click();
  await expect(resultOf(tools)).toHaveText("Saved 1 photo.");

  const file = await readExport(page, "_DSC0385.jpg");
  expect([file.width, file.height]).toEqual([876, 584]);
  expect(file.start.slice(0, 2)).toEqual([0xff, 0xd8]);
  file.colors.forEach((color, i) => {
    color.forEach((value, channel) => {
      expect(Math.abs(value - shown[i]![channel]!)).toBeLessThan(25);
    });
  });
  // The camera, and nothing that says which way up: that is done.
  const ids = file.tags.map(([tagId]) => tagId);
  expect(ids).toContain(0x0110);
  expect(ids).not.toContain(0x0112);
});

test("the version that was exported says so, until the photo changes", async ({
  page,
}) => {
  const marked = versions(page).filter({ hasText: /Exported \d/ });
  const changed = versions(page).filter({ hasText: "changed since" });
  await press(page, "Exposure", "ArrowRight", 4);
  await expect(versions(page)).toHaveCount(2);
  await expect(marked).toHaveCount(0);

  const tools = await openExport(page);
  await tools.getByRole("button", { name: "Export photo" }).click();
  await expect(resultOf(tools)).toHaveText("Saved 1 photo.");
  await enter(page, "Color");
  await expect(marked).toHaveCount(1);
  await expect(marked).toContainText("Exposure 0.20");
  await expect(changed).toHaveCount(0);
  await expect(versions(page)).toHaveCount(2);

  // It is still known when Fade is opened again.
  await page.reload();
  await expect(marked).toContainText("Exposure 0.20");
  await expect(changed).toHaveCount(0);

  await press(page, "Exposure", "ArrowRight", 2);
  await expect(versions(page)).toHaveCount(3);
  await expect(marked).toHaveCount(1);
  await expect(changed).toContainText("Exposure 0.20");
});

test("the version chosen in Export is the one that is exported", async ({
  page,
}) => {
  const times = await generated(
    "how far the light goes, twice",
    fc.tuple(fc.integer({ min: 8, max: 14 }), fc.integer({ min: 8, max: 14 })),
  );
  const before = await colorsAt(page, name, middle);
  for (const [i, presses] of times.entries()) {
    await press(page, "Exposure", "ArrowRight", presses);
    await expect(versions(page)).toHaveCount(i + 2);
  }

  const tools = await openExport(page);
  const list = page.getByRole("region", { name: "Versions", exact: true });
  await expect(list).toBeVisible();
  // On the left, as in Edit.
  expect((await list.boundingBox())!.x).toBe(0);
  const oldest = versions(page).last();
  await oldest.getByRole("button").first().click();
  await expect(oldest).toHaveAttribute("aria-current", "true");
  await expect
    .poll(async () => {
      const now = await colorsAt(page, name, middle);
      return Math.max(
        ...now.flat().map((v, i) => Math.abs(v - before.flat()[i]!)),
      );
    })
    .toBeLessThan(3);

  await tools.getByRole("button", { name: "Export photo" }).click();
  await expect(resultOf(tools)).toHaveText("Saved 1 photo.");
  const file = await readExport(page, "_DSC0385.jpg");
  file.colors.forEach((color, i) => {
    color.forEach((value, channel) => {
      expect(Math.abs(value - before[i]![channel]!)).toBeLessThan(25);
    });
  });
  await expect(oldest).toContainText(/Exported \d/);
  await expect(versions(page)).toHaveCount(times.length + 1);
});

test("a photo is exported in another format and size, which are remembered", async ({
  page,
}) => {
  const tools = await openExport(page);
  await choose(page, "Format", "PNG");
  await expect(tools.getByRole("slider")).toHaveCount(0);
  await choose(page, "Format", "WebP");
  await choose(page, "Size", "Longest side");
  await setSize(page, "Longest side", "1080");
  // It is never made larger than it is.
  await expect(tools.getByText("584 × 876 pixels")).toBeVisible();
  await tools.getByRole("button", { name: "Export photo" }).click();
  await expect(resultOf(tools)).toHaveText("Saved 1 photo.");
  const { width, height, start } = await readExport(page, "_DSC0385.webp");
  expect([width, height]).toEqual([584, 876]);
  expect(String.fromCharCode(...start.slice(8))).toBe("WEBP");

  await enter(page, "Color");
  await expect(tools).toHaveCount(0);
  await openExport(page);
  await expect(list(page, "Format")).toHaveText(/^WebP/);
});

test("a photo is made smaller, and a PNG is what is on screen", async ({
  page,
}) => {
  // Its name puts it before the photo that is in the folder already.
  const large = bitmapFile("_BIG.bmp", 1600, 800, (x, y) => [
    // In squares, so that no color looked at is where two meet.
    ...([Math.floor(x / 320) * 50, Math.floor(y / 114) * 30, 90] as const),
  ]);
  await openFolder(page, [large]);
  await preparePicker(page);
  const shown = await colorsAt(page, large.name, middle);
  const tools = await openExport(page);
  await choose(page, "Format", "PNG");
  await choose(page, "Size", "Longest side");
  await setSize(page, "Longest side", "1080");
  await expect(tools.getByText("1080 × 540 pixels")).toBeVisible();
  await tools.getByRole("button", { name: "Export photo" }).click();
  await expect(resultOf(tools)).toHaveText("Saved 1 photo.");
  const file = await readExport(page, "_BIG.png");
  expect([file.width, file.height]).toEqual([1080, 540]);
  expect(String.fromCharCode(...file.start.slice(1, 4))).toBe("PNG");
  file.colors.forEach((color, i) => {
    color.forEach((value, channel) => {
      expect(Math.abs(value - shown[i]![channel]!)).toBeLessThanOrEqual(1);
    });
  });
});

/** Without a picker, a file is downloaded. */
const forgetPicker = (page: Page) =>
  page.evaluate(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(Window.prototype, "showSaveFilePicker");
  });

/** Exports the photo on screen, for the bytes of the file. */
const download = async (page: Page, extension: string) => {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export photo" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe(`_DSC0385.${extension}`);
  return readFile(await file.path());
};

test("without a picker it is downloaded, smaller at a lower quality", async ({
  page,
}) => {
  await forgetPicker(page);
  await openExport(page);
  const exported = () => download(page, "jpg");
  const good = await exported();
  expect([...good.subarray(0, 2)]).toEqual([0xff, 0xd8]);
  await press(page, "Quality", "Home");
  await expect(slider(page, "Quality")).toHaveAttribute("aria-valuenow", "0.1");
  expect((await exported()).length).toBeLessThan(good.length / 2);
});

test("a photo is exported in every format, with its camera", async ({
  page,
}) => {
  await forgetPicker(page);
  await openExport(page);
  /** What a file of each format has in its first bytes. */
  const Formats = [
    ["JPEG", "jpg", "\xFF\xD8\xFF"],
    ["JPEG XL", "jxl", "JXL \r\n"],
    ["AVIF", "avif", "ftypavif"],
    ["TIFF", "tif", "MM\0*"],
    ["PNG", "png", "PNG\r\n"],
    ["WebP", "webp", "WEBP"],
  ] as const;
  await list(page, "Format").click();
  await expect(page.getByRole("option")).toHaveCount(Formats.length);
  await page.keyboard.press("Escape");
  for (const [format, extension, start] of Formats) {
    await choose(page, "Format", format);
    const file = await download(page, extension);
    expect(file.toString("latin1", 0, 16)).toContain(start);
    // The browser writes a WebP by itself, without one.
    const hasCamera = file.includes("ILCE-7CM2\0");
    expect(hasCamera).toBe(format !== "WebP");
  }
});

test("HDR keeps what edits make brighter than white", async ({ page }) => {
  await press(page, "Exposure", "End");
  await forgetPicker(page);
  const tools = await openExport(page);
  await choose(page, "Format", "TIFF");
  const brightest = async () => {
    const file = new Blob([new Uint8Array(await download(page, "tif"))]);
    const { depth, bytes, width, height } = await readTiff(file);
    expect([width, height]).toEqual([584, 876]);
    const view = new DataView(bytes.buffer);
    let most = 0;
    for (let at = 0; at < bytes.length; at += depth / 8) {
      const value =
        depth === 32 ? view.getFloat32(at) : view.getUint16(at) / 0xffff;
      most = Math.max(most, value);
    }
    return { depth, most };
  };
  expect(await brightest()).toEqual({ depth: 16, most: 1 });

  await tools.getByRole("switch", { name: "HDR" }).click();
  await expect(list(page, "Bit depth")).toHaveText(/^32 bits/);
  await choose(page, "Room above white", "3 stops");
  // White is 1, and three stops are eight times as bright.
  const { depth, most } = await brightest();
  expect(depth).toBe(32);
  expect(most).toBeGreaterThan(4);
  expect(most).toBeLessThanOrEqual(8);
});

test("a TIFF has each step as a layer, and they make up the photo", async ({
  page,
}) => {
  test.slow();
  await press(page, "Exposure", "ArrowRight", 4);
  await addStep(page, "Radial gradient");
  await press(page, "Exposure", "ArrowRight", 10);
  await press(page, "Opacity", "ArrowLeft", 5);
  await enter(page, "Effects");
  await press(page, "Clarity", "End");
  await enter(page, "Frame");
  await page.getByRole("button", { name: "Turn right", exact: true }).click();

  await forgetPicker(page);
  const tools = await openExport(page);
  const layers = tools.getByRole("switch", { name: "Layers" });
  await expect(layers).toBeDisabled();
  await choose(page, "Format", "TIFF");
  await tools.getByRole("switch", { name: "HDR" }).click();
  await expect(layers).toBeDisabled();
  await tools.getByRole("switch", { name: "HDR" }).click();
  const flat = await download(page, "tif");
  await layers.click();
  const layered = await download(page, "tif");
  expect(layered.length).toBeGreaterThan(flat.length * 2);

  const file = await readTiff(new Blob([new Uint8Array(layered)]));
  expect(file.bytes).toEqual(
    (await readTiff(new Blob([new Uint8Array(flat)]))).bytes,
  );
  const [original, ...steps] = (await readLayers(file.bytesOf(37724))).layers;
  expect(original!.name).toBe("Original");
  expect(steps.map(({ name }) => name)).toEqual(["Global", "Radial 1"]);
  // It is as large as the photo, although it was turned after.
  expect([original!.width, original!.height]).toEqual([876, 584]);
  const [, radial] = steps;
  expect(radial!.opacity).toBeLessThan(255);
  const covered = radial!.planes.get(-2)!;
  expect(covered[0]).toBe(0);
  expect(Math.max(...covered.slice(0, 60_000), covered[292 * 876 + 438]!)).toBe(
    0xffff,
  );

  // Laid on each other as any program does it, they are the finished photo.
  const whole = new DataView(file.bytes.buffer);
  let [furthest, compared] = [0, 0];
  for (let i = 0; i < covered.length; i++) {
    for (const channel of [0, 1, 2]) {
      const made = steps.reduce((below, { planes, opacity }) => {
        const share = ((planes.get(-2)?.[i] ?? 0xffff) / 0xffff) * opacity;
        return below + ((planes.get(channel)![i]! - below) * share) / 0xff;
      }, original!.planes.get(channel)![i]!);
      const all = [original!, ...steps].map(
        (one) => one.planes.get(channel)![i]!,
      );
      // Fade goes on with what is brighter than white, which a layer can't.
      if (all.some((value) => value === 0 || value === 0xffff)) continue;
      compared++;
      const wanted = whole.getUint16((i * 3 + channel) * 2);
      furthest = Math.max(furthest, Math.abs(made - wanted));
    }
  }
  expect(compared).toBeGreaterThan(covered.length);
  // Less than one of the 256 levels that a screen has.
  expect(furthest).toBeLessThan(257);

  // For Fade there are the steps themselves.
  const packet = String.fromCharCode(...file.bytesOf(700));
  expect(packet).toContain('"photo":"_DSC0385.JPG"');
  expect(packet).toContain('"name":"Radial 1"');
});

test("the steps in a TIFF go on where they were, and a broken one says so", async ({
  page,
}) => {
  test.slow();
  const exposure = await press(page, "Exposure", "ArrowRight", 4);
  const value = await exposure.getAttribute("aria-valuenow");
  await addStep(page, "Radial gradient");
  await forgetPicker(page);
  const tools = await openExport(page);
  await choose(page, "Format", "TIFF");
  await tools.getByRole("switch", { name: "Layers" }).click();
  const layered = await download(page, "tif");

  // Start again without them.
  await enter(page, "Color");
  await versions(page)
    .getByRole("button", { name: /^Original/ })
    .click();
  const graph = page.getByRole("list", { name: "Graph" });
  await expect(graph.getByText("Radial 1")).toBeHidden();

  const open = async (buffer: Buffer) => {
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Take steps from a TIFF" }).click();
    const file = { name: "steps.tif", mimeType: "image/tiff", buffer };
    await (await chooser).setFiles(file);
  };
  const said = page.getByRole("status", { name: "Take steps from a TIFF" });
  await open(layered.subarray(0, layered.length / 2));
  await expect(said).toContainText("damaged");
  await expect(graph.getByText("Radial 1")).toBeHidden();

  await open(layered);
  await expect(said).toContainText("The steps are on this photo");
  await expect(graph.getByText("Radial 1")).toBeVisible();
  await graph.getByRole("button", { name: "Global", exact: true }).click();
  await expect(exposure).toHaveAttribute("aria-valuenow", `${value}`);
});

test("a photo is made smaller by its sides, its pixels or its share", async ({
  page,
}) => {
  const tools = await openExport(page);
  // Of 584 by 876 pixels.
  for (const [way, to, became] of [
    ["Longest side", "438", "292 × 438 pixels"],
    ["Shortest side", "146", "146 × 219 pixels"],
    ["Megapixels", "0.1", "258 × 387 pixels"],
    ["Percent", "25", "146 × 219 pixels"],
  ] as const) {
    await choose(page, "Size", way);
    await setSize(page, way, to);
    await expect(tools.getByText(became)).toBeVisible();
  }
  await choose(page, "Size", "Full size");
  await expect(tools.getByText("584 × 876 pixels")).toBeVisible();
});

test("a file has the name, the sharpness and the camera data asked for", async ({
  page,
}) => {
  await forgetPicker(page);
  const tools = await openExport(page);
  await choose(page, "Format", "PNG");
  const plain = await download(page, "png");
  await tools.getByRole("button", { name: "More options" }).click();

  await choose(page, "Sharpening", "High");
  const sharp = await download(page, "png");
  // What differs more from pixel to pixel packs less well.
  expect(sharp.length).toBeGreaterThan(plain.length);

  expect(sharp.includes("ILCE-7CM2")).toBe(true);
  await choose(page, "Camera data", "None");
  await tools.getByRole("spinbutton", { name: "Resolution" }).fill("254");
  await tools
    .getByRole("textbox", { name: "File name" })
    .fill("cover-{number}-{name}");
  await expect(tools.getByText("Like cover-1-_DSC0385.png")).toBeVisible();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    tools.getByRole("button", { name: "Export photo" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("cover-1-_DSC0385.png");
  const bytes = await readFile(await file.path());
  expect(bytes.includes("ILCE-7CM2")).toBe(false);
  // 254 to an inch are 10,000 to a meter.
  expect(bytes.readUInt32BE(bytes.indexOf("pHYs") + 4)).toBe(10_000);
});

test("what a format can't do is shown, but greyed out", async ({ page }) => {
  const tools = await openExport(page);
  const hdr = tools.getByRole("switch", { name: "HDR" });
  const space = list(page, "Color space");
  await choose(page, "Format", "JPEG XL");
  await choose(page, "Color space", "ProPhoto RGB");
  await tools.getByRole("switch", { name: "Lossless" }).click();
  await expect(tools.getByRole("slider")).toHaveCount(0);

  await choose(page, "Format", "WebP");
  await expect(hdr).toBeDisabled();
  await expect(space).toBeDisabled();
  await expect(space).toHaveText(/^sRGB/);
  await expect(tools.getByRole("switch", { name: "Lossless" })).toHaveCount(0);

  // What was chosen is there again with a format that can do it.
  await choose(page, "Format", "JPEG XL");
  await expect(hdr).toBeEnabled();
  await expect(space).toHaveText(/^ProPhoto RGB/);
  await expect(tools.getByRole("switch", { name: "Lossless" })).toBeChecked();
});

test("an export that is called off or refused leaves no doubt", async ({
  page,
}) => {
  const answer = (error: string) =>
    page.evaluate((error) => {
      (window as any).showSaveFilePicker = async () => {
        throw new DOMException("No", error);
      };
    }, error);
  const tools = await openExport(page);
  const run = tools.getByRole("button", { name: "Export photo" });
  const result = tools.getByRole("status", { name: "Export result" });
  await answer("NotAllowedError");
  await run.click();
  await expect(result).toHaveText("The file could not be written.");
  await answer("AbortError");
  await run.click();
  await expect(result).toBeEmpty();
});

test.describe("several photos", () => {
  const names = ["_DSC0385.JPG", "_DSC0455.JPG", "_DSC0466.JPG"] as const;
  const all = names.map((name) => name.replace("JPG", "jpg"));

  /** The names in the folder that exports go to, with their first two bytes. */
  const exported = (page: Page) =>
    page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const folder = await root.getDirectoryHandle("out", { create: true });
      const files: Record<string, string> = {};
      for await (const [name, handle] of folder.entries()) {
        if (handle.kind !== "file") continue;
        const file = await (handle as FileSystemFileHandle).getFile();
        const start = new Uint8Array(await file.slice(0, 2).arrayBuffer());
        files[name] = Array.from(start, (byte) => byte.toString(16)).join("");
      }
      return files;
    });

  const asJpegs = (names: readonly string[]) =>
    Object.fromEntries(names.map((name) => [name, "ffd8"]));

  test.beforeEach(async ({ page }) => {
    await openFolder(page, names.map(fixture));
    await page.evaluate(() => {
      (window as any).asked = 0;
      (window as any).showDirectoryPicker = async () => {
        (window as any).asked++;
        const root = await navigator.storage.getDirectory();
        return root.getDirectoryHandle("out", { create: true });
      };
    });
  });

  test("only the one on screen is exported until more are chosen", async ({
    page,
  }) => {
    await preparePicker(page);
    const tools = await openExport(page);
    await tools.getByRole("button", { name: "Export photo" }).click();
    await expect(resultOf(tools)).toHaveText("Saved 1 photo.");
    expect(await page.evaluate(() => (window as any).asked)).toBe(0);
  });

  test("all are exported into one folder, asked for once", async ({ page }) => {
    await page.keyboard.press("Control+a");
    const tools = await openExport(page);
    await tools.getByRole("button", { name: "Export 3 photos" }).click();
    const result = tools.getByRole("status", { name: "Export result" });
    await expect(result).toHaveText("Saved 3 photos.");
    expect(await exported(page)).toEqual(asJpegs(all));
    expect(await page.evaluate(() => (window as any).asked)).toBe(1);
  });

  test("the chosen ones are exported, with an edit made just before", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: `Select ${names[1]}`, exact: true })
      .click({ modifiers: ["Control"] });
    const read = (name: string) =>
      page.evaluate(async (name) => {
        const root = await navigator.storage.getDirectory();
        const folder = await root.getDirectoryHandle("out");
        const file = await (await folder.getFileHandle(name)).getFile();
        const { width, height } = await createImageBitmap(file);
        const bitmap = await createImageBitmap(file);
        const context = new OffscreenCanvas(width, height).getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        const { data } = context.getImageData(0, 0, width, height);
        let spread = 0;
        for (let i = 0; i < data.length; i += 4) {
          spread += Math.abs(data[i]! - data[i + 2]!);
        }
        return spread / (data.length / 4);
      }, name);

    // Without any color, red and blue are the same everywhere.
    await press(page, "Saturation", "Home");
    const tools = await openExport(page);
    await tools.getByRole("button", { name: "Export 2 photos" }).click();
    const result = tools.getByRole("status", { name: "Export result" });
    await expect(result).toHaveText("Saved 2 photos.");
    expect(Object.keys(await exported(page)).sort()).toEqual(all.slice(0, 2));
    for (const name of all.slice(0, 2))
      expect(await read(name)).toBeLessThan(4);
  });
});

test.describe("several photos on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("all are downloaded where no folder can be picked", async ({ page }) => {
    const names = ["_DSC0385.JPG", "_DSC0455.JPG"];
    await openFolder(page, names.map(fixture));
    await page.evaluate(() => {
      Reflect.deleteProperty(window, "showDirectoryPicker");
      Reflect.deleteProperty(Window.prototype, "showDirectoryPicker");
    });
    const downloads: string[] = [];
    page.on("download", (file) => downloads.push(file.suggestedFilename()));
    await openOnPhone(page, "Library");
    await page.getByRole("checkbox", { name: "Choose _DSC0385.JPG" }).tap();
    await withChosen(page, "Choose all photos");
    await openOnPhone(page, "Export");
    const tools = page.getByRole("group", { name: "Export tools" });
    await tools.getByRole("button", { name: "Export 2 photos" }).tap();
    await expect(
      tools.getByRole("status", { name: "Export result" }),
    ).toHaveText("Saved 2 photos.");
    await expect
      .poll(() => [...downloads].sort())
      .toEqual(["_DSC0385.jpg", "_DSC0455.jpg"]);
  });
});
