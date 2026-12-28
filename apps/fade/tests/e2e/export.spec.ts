import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { bitmapFile } from "./chart";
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

const openExport = async (page: Page) => {
  await enter(page, "Export");
  return page.getByRole("group", { name: "Export tools" });
};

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
  await expect(tools.getByText("Saved as _DSC0385.jpg")).toBeVisible();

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

test("a photo is exported in another format and size, which are remembered", async ({
  page,
}) => {
  const tools = await openExport(page);
  await tools.getByRole("radio", { name: "PNG" }).click();
  await expect(tools.getByRole("slider")).toHaveCount(0);
  await tools.getByRole("radio", { name: "WebP" }).click();
  await tools.getByRole("combobox", { name: "Longest side" }).click();
  await page.getByRole("option", { name: "1080 pixels" }).click();
  // It is never made larger than it is.
  await expect(tools.getByText("584 × 876 pixels")).toBeVisible();
  await tools.getByRole("button", { name: "Export photo" }).click();
  await expect(tools.getByText("Saved as _DSC0385.webp")).toBeVisible();
  const { width, height, start } = await readExport(page, "_DSC0385.webp");
  expect([width, height]).toEqual([584, 876]);
  expect(String.fromCharCode(...start.slice(8))).toBe("WEBP");

  await page.keyboard.press("Escape");
  await expect(tools).toHaveCount(0);
  await openExport(page);
  await expect(tools.getByRole("radio", { name: "WebP" })).toBeChecked();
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
  await tools.getByRole("radio", { name: "PNG" }).click();
  await tools.getByRole("combobox", { name: "Longest side" }).click();
  await page.getByRole("option", { name: "1080 pixels" }).click();
  await expect(tools.getByText("1080 × 540 pixels")).toBeVisible();
  await tools.getByRole("button", { name: "Export photo" }).click();
  await expect(tools.getByText("Saved as _BIG.png")).toBeVisible();
  const file = await readExport(page, "_BIG.png");
  expect([file.width, file.height]).toEqual([1080, 540]);
  expect(String.fromCharCode(...file.start.slice(1, 4))).toBe("PNG");
  file.colors.forEach((color, i) => {
    color.forEach((value, channel) => {
      expect(Math.abs(value - shown[i]![channel]!)).toBeLessThanOrEqual(1);
    });
  });
});

test("without a picker it is downloaded, smaller at a lower quality", async ({
  page,
}) => {
  await page.evaluate(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(Window.prototype, "showSaveFilePicker");
  });
  const tools = await openExport(page);
  const exported = async () => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      tools.getByRole("button", { name: "Export photo" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("_DSC0385.jpg");
    return readFile(await download.path());
  };
  const good = await exported();
  expect([...good.subarray(0, 2)]).toEqual([0xff, 0xd8]);
  await press(page, "Quality", "Home");
  await expect(slider(page, "Quality")).toHaveAttribute("aria-valuenow", "0.1");
  expect((await exported()).length).toBeLessThan(good.length / 2);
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

  test("all are exported into one folder, asked for once", async ({ page }) => {
    const tools = await openExport(page);
    const which = tools.getByRole("radiogroup", { name: "Photos to export" });
    await expect(which.getByRole("radio")).toHaveCount(2);
    await expect(which.getByRole("radio", { name: "This one" })).toBeChecked();
    await which.getByRole("radio", { name: "All 3" }).click();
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
    await expect(tools.getByRole("radio", { name: "Chosen, 2" })).toBeChecked();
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
    await page
      .getByRole("navigation", { name: "Workspaces" })
      .getByRole("button", { name: "Export" })
      .tap();
    const tools = page.getByRole("group", { name: "Export tools" });
    await tools.getByRole("radio", { name: "All 2" }).tap();
    await tools.getByRole("button", { name: "Export 2 photos" }).tap();
    await expect(
      tools.getByRole("status", { name: "Export result" }),
    ).toHaveText("Saved 2 photos.");
    await expect
      .poll(() => [...downloads].sort())
      .toEqual(["_DSC0385.jpg", "_DSC0455.jpg"]);
  });
});
