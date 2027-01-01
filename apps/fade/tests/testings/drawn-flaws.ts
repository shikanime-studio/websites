import type { Page } from "@playwright/test";
import { DrawnFaces, drawnPeople, DrawnSize } from "./drawn-face";

/**
 * The drawn people again, with what a fine retouch takes out. All of it is
 * drawn from between the eyes of each of them.
 */

/** Red from a flash, in the middle of each iris. */
export const RedPupil = { x: 55, y: -1, radius: 8 } as const;
/** A line across the neck. */
export const NeckLine = { x: 0, y: 240 } as const;
/** A crease down the clothes, and false colors beside it. */
export const Crease = { x: -110, y: 430 } as const;
export const Moire = { x: 110, y: 430, wide: 64, stripe: 8 } as const;
/** A crease down the backdrop, above the clothes of both. */
export const WallCrease = { x: -235, y: -200 } as const;

export async function drawnFlaws(page: Page) {
  const portrait = await drawnPeople(page);
  const bytes = await page.evaluate(
    async ({ portrait, size, faces, pupil, neck, crease, moire, wall }) => {
      const people = await createImageBitmap(
        new Blob([Uint8Array.from(portrait)]),
      );
      const canvas = new OffscreenCanvas(size.width, size.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(people, 0, 0);
      const down = (x: number, y: number, half: number) => {
        context.beginPath();
        context.moveTo(x - 4, y - half);
        context.quadraticCurveTo(x + 4, y, x - 4, y + half);
        context.stroke();
      };
      for (const { x, y } of faces) {
        context.save();
        context.translate(x, y);
        context.lineCap = "round";
        context.filter = "blur(5px)";
        context.lineWidth = 14;
        context.strokeStyle = "rgb(0 0 0 / 30%)";
        down(crease.x, crease.y, 90);
        context.strokeStyle = "rgb(0 0 0 / 22%)";
        down(wall.x, wall.y, 90);
        context.filter = "blur(1px)";
        context.lineWidth = 4;
        context.strokeStyle = "rgb(96 48 32 / 55%)";
        context.beginPath();
        context.moveTo(-40, neck.y - 4);
        context.quadraticCurveTo(0, neck.y + 4, 40, neck.y - 4);
        context.stroke();
        context.filter = "blur(2px)";
        for (let at = 0; at < moire.wide; at += moire.stripe) {
          const isOdd = (at / moire.stripe) % 2 === 1;
          context.fillStyle = isOdd
            ? "rgb(255 80 160 / 22%)"
            : "rgb(60 220 90 / 18%)";
          const left = moire.x - moire.wide / 2 + at;
          context.fillRect(left, moire.y - 50, moire.stripe, 100);
        }
        context.filter = "blur(1px)";
        context.fillStyle = "#d4202c";
        for (const side of [-1, 1]) {
          context.beginPath();
          context.arc(side * pupil.x, pupil.y, pupil.radius, 0, Math.PI * 2);
          context.fill();
        }
        context.restore();
      }
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    {
      ...{ portrait: [...portrait.bytes], size: DrawnSize, faces: DrawnFaces },
      ...{ pupil: RedPupil, neck: NeckLine, crease: Crease },
      ...{ moire: Moire, wall: WallCrease },
    },
  );
  return { name: "flaws.png", bytes: Uint8Array.from(bytes) };
}
