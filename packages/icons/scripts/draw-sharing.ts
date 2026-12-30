import type { AppName } from "@shikanime-studio/design/ports";
import { Buffer } from "node:buffer";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { palette } from "@shikanime-studio/design/palette";
import { sharingPicture } from "@shikanime-studio/design/search/sharing-picture";
import sharp from "sharp";
import { nameBox, sharingGround, sharingNames } from "../src/sharing.ts";

/** Draws the picture of every shared link again, after a change to a mark. */

const fontfile = createRequire(import.meta.url).resolve(
  "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
);

const line = async (text: string, points: number, color: string) => {
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${color}" letter_spacing="${String(-points * 30)}">${text}</span>`,
      font: `Inter Variable Medium ${String(points)}`,
      fontfile,
      width: nameBox.width,
      wrap: "word",
      rgba: true,
      dpi: 72,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, height: info.height };
};

const [ink] = palette.ink;
for (const app of Object.keys(sharingNames) as AppName[]) {
  const name = await line(sharingNames[app], 128, ink);
  await sharp(Buffer.from(sharingGround(app)))
    .composite([
      {
        input: name.input,
        left: nameBox.left,
        top: Math.round((sharingPicture.height - name.height) / 2),
      },
    ])
    .png({ palette: true, colours: 64, compressionLevel: 9 })
    .toFile(
      fileURLToPath(
        new URL(`../../../apps/${app}/public/share.png`, import.meta.url),
      ),
    );
}
