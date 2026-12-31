import type { Page } from "@playwright/test";
import { drawnBodies } from "./drawn-body";
import { DrawnFaces, drawnPeople, DrawnSize } from "./drawn-face";

/** The drawn people again, in what cosplay brings: wigs, and a crowd behind. */

/** Where the wigs shine, and where strands stick out, from between the eyes. */
export const WigShine = { x: 0, y: -160 } as const;
export const LooseStrand = { x: 205, y: -60 } as const;

/** The row of specks where the lace of the wigs is glued to the forehead. */
export const Lace = { y: -100, apart: 14, count: 5 } as const;

/** What can be wrong with a wig. With all at once, no model takes it for hair. */
export type Flaw = "shine" | "strands" | "lace";

/** Both wear wigs with one flaw. */
export async function drawnWigs(page: Page, flaw: Flaw) {
  const portrait = await drawnPeople(page);
  const bytes = await page.evaluate(
    async ({ portrait, size, faces, shine, strand, lace, flaw }) => {
      const people = await createImageBitmap(
        new Blob([Uint8Array.from(portrait)]),
      );
      const canvas = new OffscreenCanvas(size.width, size.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(people, 0, 0);
      for (const { x, y } of faces) {
        context.save();
        context.translate(x, y);
        context.lineCap = "round";
        // Light on the crown, in a band as it is on plastic hair.
        context.filter = "blur(6px)";
        context.strokeStyle = "rgb(255 250 245 / 50%)";
        context.lineWidth = 14;
        context.beginPath();
        context.moveTo(shine.x - 60, shine.y + 10);
        context.quadraticCurveTo(shine.x, shine.y - 10, 60, shine.y + 10);
        if (flaw === "shine") context.stroke();
        context.filter = "blur(1px)";
        context.fillStyle = "#b9785a";
        const specks = flaw === "lace" ? lace.count : 0;
        for (let speck = 0; speck < specks; speck++) {
          const across = (speck - (lace.count - 1) / 2) * lace.apart;
          context.beginPath();
          context.arc(across, lace.y, 4, 0, Math.PI * 2);
          context.fill();
        }
        context.filter = "none";
        context.strokeStyle = "#2c1d16";
        context.lineWidth = 2.5;
        for (const side of flaw === "strands" ? [-1, 1] : []) {
          for (const down of [-60, 0, 60]) {
            context.beginPath();
            context.moveTo(side * 120, strand.y + down + 30);
            context.quadraticCurveTo(
              ...([side * 170, strand.y + down + 10] as const),
              ...([side * strand.x, strand.y + down] as const),
            );
            context.lineTo(side * (strand.x + 20), strand.y + down - 4);
            context.stroke();
          }
        }
        context.restore();
      }
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    {
      ...{ portrait: [...portrait.bytes], size: DrawnSize, faces: DrawnFaces },
      ...{ shine: WigShine, strand: LooseStrand, lace: Lace, flaw },
    },
  );
  return { name: "wigs.png", bytes: Uint8Array.from(bytes) };
}

/** Where the small one stands, as fractions: the top left, and how large. */
export const Behind = { left: 0.62, top: 0.5, scale: 0.45 } as const;

/** One of them in front, and the other far behind, on the same floor. */
export async function drawnCrowd(page: Page) {
  const bodies = await drawnBodies(page);
  const bytes = await page.evaluate(
    async ({ bodies, behind }) => {
      const people = await createImageBitmap(
        new Blob([Uint8Array.from(bodies)]),
      );
      const { width, height } = people;
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d")!;
      /** Without the wall and the floor, which are the same all across. */
      const cutOut = (left: number) => {
        const cut = new OffscreenCanvas(width / 2, height);
        const inside = cut.getContext("2d")!;
        inside.drawImage(people, -left, 0);
        const image = inside.getImageData(0, 0, cut.width, height);
        const { data } = image;
        for (let at = 0; at < data.length; at += 4) {
          const first = Math.floor(at / 4 / cut.width) * cut.width * 4;
          const away = [0, 1, 2].map((i) =>
            Math.abs(data[at + i]! - data[first + i]!),
          );
          if (Math.max(...away) < 8) data[at + 3] = 0;
        }
        inside.putImageData(image, 0, 0);
        return cut;
      };
      context.drawImage(people, 0, 0, 1, height, 0, 0, width, height);
      const { left, top, scale } = behind;
      context.drawImage(
        cutOut(width / 2),
        ...([left * width, top * height] as const),
        ...([(width / 2) * scale, height * scale] as const),
      );
      context.drawImage(cutOut(0), 0, 0);
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    { bodies: [...bodies.bytes], behind: Behind },
  );
  return { name: "crowd.png", bytes: Uint8Array.from(bytes) };
}
