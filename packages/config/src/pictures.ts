import type { Locator, Page } from "@playwright/test";
import type { Buffer } from "node:buffer";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/** Wide enough for the widest column of text, on a sharp screen. */
const Widest = 1536;

/** An app keeps smaller ones on the device, to be read without a connection. */
const Largest = 200_000;

/** Keeps a picture of a guide, in the folder `images` beside its pages. */
export async function save(guide: URL, name: string, image: Buffer) {
  const file = fileURLToPath(new URL(`images/${name}.webp`, guide));
  await mkdir(new URL("images/", guide), { recursive: true });
  const { size } = await sharp(image)
    .resize({ width: Widest, withoutEnlargement: true })
    .webp({ quality: 80, effort: 6 })
    .toFile(file);
  if (size > Largest) throw new Error(`${name} is too large: ${size} bytes`);
}

/** A part of the window, with a little of what is around it. */
export async function shoot(
  guide: URL,
  page: Page,
  name: string,
  parts?: readonly Locator[],
) {
  if (!parts) return save(guide, name, await page.screenshot());
  const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
  const seen = boxes.filter((box) => box !== null);
  const { width, height } = page.viewportSize()!;
  const left = Math.max(0, Math.min(...seen.map(({ x }) => x)));
  const top = Math.max(0, Math.min(...seen.map(({ y }) => y)));
  const right = Math.min(width, Math.max(...seen.map((b) => b.x + b.width)));
  const bottom = Math.min(height, Math.max(...seen.map((b) => b.y + b.height)));
  const clip = { x: left, y: top, width: right - left, height: bottom - top };
  await save(guide, name, await page.screenshot({ clip }));
}

/** Puts a number on each of these, in the order that the text tells of them. */
export async function number(page: Page, parts: readonly Locator[]) {
  const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
  await page.evaluate(
    (places) => {
      for (const [index, { x, y }] of places.entries()) {
        const mark = document.createElement("div");
        mark.textContent = String(index + 1);
        mark.style.cssText = `position:fixed;z-index:9999;left:${x}px;top:${y}px;
          width:26px;height:26px;border-radius:13px;display:grid;
          place-items:center;background:#1a1a1a;color:#fff;
          border:2px solid #fff;font:600 13px/1 Inter,sans-serif;`;
        document.body.appendChild(mark);
      }
    },
    boxes
      .filter((box) => box !== null)
      // Beside a small one, whose name has to stay readable.
      .map(({ x, y, width, height }) =>
        height < 60
          ? { x: x + width - 13, y: y + height - 10 }
          : { x: x + width / 2 - 13, y: y + 6 },
      ),
  );
}
