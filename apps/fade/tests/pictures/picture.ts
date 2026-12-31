import type { Page } from "@playwright/test";
import type { Buffer } from "node:buffer";
import { save } from "@shikanime-studio/config/pictures";
import sharp from "sharp";
import { photo } from "../testings/folder";

/** The pages that the pictures are for. */
export const Guide = new URL("../../guide/", import.meta.url);

/** What is on screen of the photo itself. */
export async function drawn(page: Page, name: string): Promise<Buffer> {
  const url = await photo(page, name).evaluate((canvas) =>
    canvas instanceof HTMLCanvasElement ? canvas.toDataURL("image/png") : "",
  );
  const response = await fetch(url);
  return sharp(await response.arrayBuffer())
    .png()
    .toBuffer();
}

/** Puts pictures of one height side by side, such as before and after. */
export async function saveBeside(name: string, images: readonly Buffer[]) {
  const [height, gap] = [900, 12];
  const same = await Promise.all(
    images.map((image) =>
      sharp(image)
        .resize({ height })
        .flatten({ background: "white" })
        .toBuffer({ resolveWithObject: true }),
    ),
  );
  const lefts = same.map((_, index) =>
    same.slice(0, index).reduce((sum, { info }) => sum + info.width + gap, 0),
  );
  const width = same.reduce((sum, { info }) => sum + info.width + gap, -gap);
  const image = await sharp({
    create: { width, height, channels: 4, background: "#00000000" },
  })
    .composite(
      same.map(({ data }, index) => ({
        input: data,
        left: lefts[index]!,
        top: 0,
      })),
    )
    .png()
    .toBuffer();
  await save(Guide, name, image);
}
