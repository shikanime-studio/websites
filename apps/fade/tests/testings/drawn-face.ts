import type { Page } from "@playwright/test";

/**
 * Two people who are nobody, next to each other: drawn with enough light and
 * shade for the models to take them for people. Their faces are upright, and it
 * is known where everything of them is.
 */

/** In pixels of the picture. */
export const DrawnSize = { width: 1200, height: 900 };
/** Between the eyes, for each of the two. */
export const DrawnFaces = [
  { x: 330, y: 330 },
  { x: 870, y: 330 },
] as const;
/** How far the eyes of each are apart. */
export const DrawnApart = 110;

/** What is behind them, from the top to the bottom. */
const GreyWall = ["#9aa7b0", "#6d7a84"] as const;

/** The skin below the jaw, in the light of the face. */
const DrawnNeck = "#c08f74";

/** As a file that Fade can open. */
export async function drawnPeople(
  page: Page,
  wall: readonly [string, string] = GreyWall,
  neck = DrawnNeck,
) {
  await page.goto("/");
  const bytes = await page.evaluate(
    async ({ size, faces, colors, neck }) => {
      const canvas = new OffscreenCanvas(size.width, size.height);
      const context = canvas.getContext("2d")!;
      const wall = context.createLinearGradient(0, 0, 0, size.height);
      wall.addColorStop(0, colors[0]);
      wall.addColorStop(1, colors[1]);
      context.fillStyle = wall;
      context.fillRect(0, 0, size.width, size.height);

      const shape = (
        color: string | CanvasGradient,
        blur: number,
        path: () => void,
      ) => {
        context.save();
        context.filter = blur > 0 ? `blur(${blur}px)` : "none";
        context.fillStyle = color;
        context.beginPath();
        path();
        context.fill();
        context.restore();
      };
      const round = (x: number, y: number, wide: number, high: number) => () =>
        context.ellipse(x, y, wide, high, 0, 0, Math.PI * 2);

      for (const { x, y } of faces) {
        context.save();
        context.translate(x, y);
        shape("#2c1d16", 3, round(0, -10, 138, 185));
        shape("#2c1d16", 6, () => context.rect(-135, 0, 270, 230));
        // Shoulders and neck.
        shape("#31506e", 2, () => {
          context.moveTo(-250, 580);
          context.quadraticCurveTo(-240, 300, -70, 270);
          context.lineTo(70, 270);
          context.quadraticCurveTo(240, 300, 250, 580);
        });
        shape(neck, 2, () => {
          context.moveTo(-52, 130);
          context.lineTo(-60, 275);
          context.quadraticCurveTo(0, 330, 60, 275);
          context.lineTo(52, 130);
        });
        shape("#8f624c", 10, round(0, 205, 55, 28));
        // The head, lit from the front.
        const skin = context.createRadialGradient(-10, 10, 20, 0, 30, 190);
        skin.addColorStop(0, "#f0c9ae");
        skin.addColorStop(0.55, "#dcaa8b");
        skin.addColorStop(1, "#a87258");
        shape(skin, 1, () => {
          context.moveTo(-108, -30);
          context.bezierCurveTo(-112, -165, 112, -165, 108, -30);
          context.bezierCurveTo(112, 70, 75, 150, 28, 188);
          context.quadraticCurveTo(0, 204, -28, 188);
          context.bezierCurveTo(-75, 150, -112, 70, -108, -30);
        });
        shape("#2c1d16", 3, () => {
          context.moveTo(-122, -20);
          context.bezierCurveTo(-125, -200, 125, -200, 122, -20);
          context.bezierCurveTo(100, -105, 40, -125, -20, -118);
          context.bezierCurveTo(-70, -110, -105, -80, -122, -20);
        });
        for (const side of [-1, 1]) {
          const eye = side * 55;
          shape("rgb(120 72 54 / 55%)", 7, round(eye, -8, 34, 16));
          shape("rgb(226 130 110 / 35%)", 14, round(side * 66, 70, 28, 20));
          shape("#3a261c", 2, () => {
            context.moveTo(eye - side * 34, -36);
            context.quadraticCurveTo(eye, -52, eye + side * 36, -36);
            context.quadraticCurveTo(eye, -42, eye - side * 34, -36);
          });
          const lids = () => {
            context.moveTo(eye - 25, 2);
            context.quadraticCurveTo(eye, -17, eye + 25, 2);
            context.quadraticCurveTo(eye, 14, eye - 25, 2);
          };
          shape("#f4efea", 0.6, lids);
          context.save();
          context.beginPath();
          lids();
          context.clip();
          shape("#5a7d8c", 0.5, round(eye, -1, 11, 11));
          shape("#15100e", 0.5, round(eye, -1, 5, 5));
          shape("#ffffff", 0, round(eye + 3, -5, 2.4, 2.4));
          context.restore();
          context.strokeStyle = "#2a1813";
          context.lineWidth = 3;
          context.beginPath();
          context.moveTo(eye - 26, 2);
          context.quadraticCurveTo(eye, -18, eye + 26, 2);
          context.stroke();
          // The side of the nose, its wing and its nostril.
          shape("rgb(130 80 60 / 40%)", 6, round(side * 15, 40, 5, 34));
          shape("rgb(130 80 60 / 55%)", 3, round(side * 23, 77, 6, 9));
          shape("#5e3427", 1.5, round(side * 10, 86, 6, 3.5));
        }
        shape("rgb(255 236 220 / 70%)", 6, round(0, 45, 6, 32));
        shape("rgb(255 236 220 / 60%)", 5, round(0, 72, 10, 8));
        shape("rgb(120 72 54 / 40%)", 5, round(0, 94, 18, 4));
        shape("#b4574f", 1, () => {
          context.moveTo(-42, 126);
          context.quadraticCurveTo(-14, 111, 0, 117);
          context.quadraticCurveTo(14, 111, 42, 126);
          context.quadraticCurveTo(0, 156, -42, 126);
        });
        context.strokeStyle = "#6e2c29";
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(-42, 126);
        context.quadraticCurveTo(0, 132, 42, 126);
        context.stroke();
        shape("rgb(120 72 54 / 45%)", 5, round(0, 158, 22, 4));
        context.restore();
      }
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    { size: DrawnSize, faces: DrawnFaces, colors: wall, neck },
  );
  return { name: "drawn.png", bytes: Uint8Array.from(bytes) };
}
