import type { Page } from "@playwright/test";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { colorChart } from "./chart";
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
import { lensRaf } from "./raf";

/** What the Library says of a file, and which files it can show. */

const camera = fixture("_DSC0385.JPG");
const text = (name: string, content: string) => ({
  name,
  bytes: new TextEncoder().encode(content),
});

test.beforeEach(() => {
  test.setTimeout(90_000);
});

test("a photo says what it is and how it was taken", async ({ page }) => {
  await openFolder(page, [camera, colorChart]);
  await enter(page, "Library");
  const tools = page.getByRole("group", { name: "Library tools" });
  const facts = [
    ...[camera.name, "584 × 876", "438.6kB", "SONY ILCE-7CM2"],
    ...["SIRUI 85mm F1.4 FE", "f/4", "1/640s", "20000", "85mm"],
  ];
  for (const fact of facts) {
    await expect(tools.getByText(fact, { exact: true })).toBeVisible();
  }

  // A picture that no camera took says nothing of one.
  await select(page, colorChart.name);
  await expect(tools.getByText("240 × 160")).toBeVisible();
  await expect(tools.getByText("ISO", { exact: true })).toHaveCount(0);
});

/** Files that the browser makes itself, of a red picture. */
const made = (page: Page) =>
  page.evaluate(async () => {
    const encode = async (blob: Blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
    };
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [64, 48];
    const context = canvas.getContext("2d")!;
    const paint = () => {
      context.fillStyle = "rgb(200, 30, 30)";
      context.fillRect(0, 0, 64, 48);
    };
    paint();
    const still = (type: string) =>
      new Promise<Blob>((done) =>
        canvas.toBlob((blob) => done(blob!), type, 1),
      );
    const film = new MediaRecorder(canvas.captureStream(30), {
      mimeType: "video/webm",
    });
    const parts: Blob[] = [];
    film.ondataavailable = ({ data }) => parts.push(data);
    const ended = new Promise((done) => (film.onstop = done));
    film.start();
    for (let i = 0; i < 10; i++) {
      paint();
      await new Promise((next) => setTimeout(next, 40));
    }
    film.stop();
    await ended;
    return {
      png: await encode(await still("image/png")),
      webp: await encode(await still("image/webp")),
      webm: await encode(new Blob(parts)),
    };
  });

/** A tenth of a second of silence. */
function wav() {
  const samples = 800;
  const bytes = Buffer.alloc(44 + samples, 128);
  bytes.write("RIFF");
  bytes.writeUInt32LE(36 + samples, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(8000, 24);
  bytes.writeUInt32LE(8000, 28);
  bytes.writeUInt16LE(1, 32);
  bytes.writeUInt16LE(8, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(samples, 40);
  return bytes;
}

test("files of every kind can be looked at, and photos edited", async ({
  page,
}) => {
  await page.goto("/");
  const { png, webp, webm } = await made(page);
  const files = [
    { name: "1.png", bytes: Buffer.from(png, "base64") },
    { name: "2.webp", bytes: Buffer.from(webp, "base64") },
    { name: "3.webm", bytes: Buffer.from(webm, "base64") },
    { name: "4.wav", bytes: wav() },
    { name: "5.bin", bytes: Uint8Array.from([1, 2, 3, 0, 255]) },
  ];
  await openFolder(page, files);
  for (const name of ["1.png", "2.webp"]) {
    await select(page, name);
    await expect(photo(page, name)).toBeVisible();
    const [red] = await colorsAt(page, name, [[0.5, 0.5]]);
    [200, 30, 30].forEach((value, i) => {
      expect(Math.abs(red![i]! - value)).toBeLessThan(6);
    });
    await press(page, "Saturation", "Home");
    await expect
      .poll(async () => {
        const [color] = await colorsAt(page, name, [[0.5, 0.5]]);
        return Math.max(...color!) - Math.min(...color!);
      })
      .toBeLessThan(2);
  }

  const stage = page.locator("video, audio");
  await select(page, "3.webm");
  await expect(page.locator("video[aria-label='3.webm']")).toBeVisible();
  await expect
    .poll(() =>
      stage.evaluate((element) => (element as HTMLVideoElement).videoWidth),
    )
    .toBe(64);
  await select(page, "4.wav");
  await expect(page.locator("audio[aria-label='4.wav']")).toBeVisible();
  await expect
    .poll(() =>
      stage.evaluate((element) => (element as HTMLAudioElement).duration),
    )
    .toBeCloseTo(0.1, 1);
  await select(page, "5.bin");
  await expect(
    page.getByText("Preview not available for this file type"),
  ).toBeVisible();
  await expect(stage).toHaveCount(0);
});

test("files of one name are one photo", async ({ page }) => {
  const raf = lensRaf();
  await openFolder(page, [
    colorChart,
    raf,
    text("lens.xmp", "<x/>"),
    text("lens.txt", "Taken at dawn"),
  ]);
  await enter(page, "Library");
  await expect(page.getByRole("button", { name: /^Select / })).toHaveCount(2);
  await select(page, raf.name);
  const tools = page.getByRole("group", { name: "Library tools" });
  await expect(tools.getByText("lens.xmp")).toBeVisible();
  await expect(tools.getByText("lens.txt")).toBeVisible();
  await select(page, colorChart.name);
  await expect(tools.getByText("lens.xmp")).toHaveCount(0);
});

/** What the browser says when it is asked for a folder. */
const answer = (page: Page, error: string) =>
  page.evaluate((error) => {
    (window as any).showDirectoryPicker = async () => {
      throw new DOMException("No", error);
    };
  }, error);

test("a folder that is not opened leaves the one that is", async ({ page }) => {
  await openFolder(page, [camera]);
  await enter(page, "Library");
  const open = page.getByRole("button", { name: "Choose a folder" });
  const failed = page
    .getByLabel("Notifications")
    .getByText("Failed to open that directory");
  const kept = page.getByRole("button", { name: `Select ${camera.name}` });
  await answer(page, "AbortError");
  await open.click();
  await expect(kept).toBeVisible();
  await expect(failed).toHaveCount(0);
  await answer(page, "SecurityError");
  await open.click();
  await expect(failed).toBeVisible();
  await expect(kept).toBeVisible();
});

test("an address of a workspace that is not there still opens", async ({
  page,
}) => {
  await openFolder(page, [camera], "/?workspace=darkroom&modal=nothing");
  await expect(slider(page, "Exposure")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("keys that were changed do what they were changed to", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "fade-keymaps",
      JSON.stringify({ navigateNext: "j", navigatePrevious: "k" }),
    ),
  );
  const next = fixture("_DSC0455.JPG");
  await openFolder(page, [camera, next]);
  const isOpen = (name: string) =>
    expect(
      page.getByRole("button", { name: `Select ${name}` }),
    ).toHaveAttribute("aria-current", "true");
  await isOpen(camera.name);
  await page.keyboard.press("ArrowRight");
  await isOpen(camera.name);
  await page.keyboard.press("j");
  await isOpen(next.name);
  await page.keyboard.press("k");
  await isOpen(camera.name);
});
