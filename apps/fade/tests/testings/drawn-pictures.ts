import type { Page } from "@playwright/test";
import type { FolderFile } from "./folder";

/** Pictures to put over photos, as people have them, drawn by the browser. */

export const DrawnPictures = ["leak", "paper", "dust", "frame"] as const;
export type DrawnPicture = (typeof DrawnPictures)[number];

/** In a file that is called like this. */
export async function drawnPicture(
  page: Page,
  kind: DrawnPicture,
  name: string,
): Promise<FolderFile> {
  const bytes = await page.evaluate(async (kind) => {
    const [width, height] = [1500, 1000];
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d")!;
    // The same every time.
    let seed = 7;
    const next = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    const fill = (color: CanvasGradient | string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
    };
    const glow = (x: number, y: number, far: number, color: string) => {
      const light = context.createRadialGradient(x, y, 0, x, y, far);
      light.addColorStop(0, color);
      light.addColorStop(1, "transparent");
      fill(light);
    };
    const speck = (far: number, color: string) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(next() * width, next() * height, far, 0, Math.PI * 2);
      context.fill();
    };
    const drawings = {
      leak: () => {
        fill("black");
        context.globalCompositeOperation = "lighter";
        glow(0, height * 0.3, 700, "rgb(255 90 20)");
        glow(0, height * 0.8, 450, "rgb(255 170 60)");
        glow(width, height, 500, "rgb(150 30 60)");
      },
      paper: () => {
        fill("rgb(128 128 128)");
        for (let at = 0; at < 30000; at++) {
          const light = Math.round(90 + next() * 80);
          speck(0.6 + next() * 2, `rgb(${light} ${light} ${light} / 60%)`);
        }
        for (let at = 0; at < 14; at++) {
          context.strokeStyle = at % 2 ? "rgb(205 205 205)" : "rgb(60 60 60)";
          context.lineWidth = 1 + next() * 3;
          context.beginPath();
          context.moveTo(next() * width, 0);
          context.lineTo(next() * width, height);
          context.stroke();
        }
      },
      dust: () => {
        fill("black");
        for (let at = 0; at < 400; at++) {
          speck(0.5 + next() * 3, `rgb(255 255 255 / ${next()})`);
        }
      },
      frame: () => {
        fill("rgb(244 240 230)");
        context.clearRect(90, 90, width - 180, height - 180);
      },
    };
    drawings[kind]();
    const blob = await canvas.convertToBlob({ type: "image/png" });
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, kind);
  return { name, bytes: Uint8Array.from(bytes) };
}
