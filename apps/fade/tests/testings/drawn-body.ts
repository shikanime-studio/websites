import type { Page } from "@playwright/test";
import { DrawnFaces, drawnPeople } from "./drawn-face";

/**
 * Two people who are nobody, from head to foot next to each other: drawn with
 * enough light and shade for the models to take them for people. They stand with
 * their arms away from them, in dark clothes before a light wall.
 */

/** In pixels of the picture. */
export const DrawnSize = { width: 1200, height: 900 };
/** The middle of the shoulders, for each of the two. */
export const DrawnBodies = [
  { x: 330, y: 240 },
  { x: 870, y: 240 },
] as const;
/** From the middle to each side, and from the shoulders down to there. */
export const DrawnSides = {
  waist: { half: 50, down: 150 },
  hips: { half: 66, down: 235 },
} as const;

/** As a file that Fade can open. */
export async function drawnBodies(page: Page) {
  // Their heads are those of the ones who are drawn from close up.
  const portrait = await drawnPeople(page);
  const bytes = await page.evaluate(
    async ({ size, bodies, sides: { waist, hips }, portrait, head }) => {
      const heads = await createImageBitmap(
        new Blob([Uint8Array.from(portrait)]),
      );
      const canvas = new OffscreenCanvas(size.width, size.height);
      const context = canvas.getContext("2d")!;
      const wall = context.createLinearGradient(0, 0, 0, size.height);
      wall.addColorStop(0, "#d3d9dc");
      wall.addColorStop(0.85, "#b9c1c6");
      wall.addColorStop(0.86, "#a39a8f");
      wall.addColorStop(1, "#b5aca1");
      context.fillStyle = wall;
      context.fillRect(0, 0, size.width, size.height);

      type Color = string | CanvasGradient;
      const shape = (color: Color, blur: number, path: () => void) => {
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
      /** A limb, thinner towards its end, lighter in its middle. */
      const limb = (
        [dark, light]: readonly [string, string],
        [ax, ay, a]: readonly [number, number, number],
        [bx, by, b]: readonly [number, number, number],
      ) => {
        const long = Math.hypot(bx - ax, by - ay);
        const [x, y] = [(by - ay) / long, (ax - bx) / long];
        const shade = context.createLinearGradient(
          ...([ax - x * a, ay - y * a] as const),
          ...([ax + x * a, ay + y * a] as const),
        );
        shade.addColorStop(0, dark);
        shade.addColorStop(0.45, light);
        shade.addColorStop(1, dark);
        shape(shade, 0.6, () => {
          context.moveTo(ax - x * a, ay - y * a);
          context.lineTo(bx - x * b, by - y * b);
          context.lineTo(bx + x * b, by + y * b);
          context.lineTo(ax + x * a, ay + y * a);
        });
        shape(shade, 0.6, round(ax, ay, a, a));
        shape(shade, 0.6, round(bx, by, b, b));
      };
      const skin = ["#a87258", "#eac0a4"] as const;
      const jeans = ["#1c2942", "#34486c"] as const;
      const shirt = ["#27452f", "#4a7a55"] as const;

      for (const { x, y } of bodies) {
        context.save();
        context.translate(x, y);
        shape("rgb(60 55 50 / 45%)", 12, round(0, 625, 130, 12));
        for (const side of [-1, 1]) {
          // Legs and shoes, arms and hands.
          limb(jeans, [side * 33, 240, 32], [side * 48, 420, 25]);
          limb(jeans, [side * 48, 420, 25], [side * 54, 590, 17]);
          shape("#23201f", 1, round(side * 62, 612, 26, 14));
          limb(shirt, [side * 82, 20, 24], [side * 128, 125, 17]);
          limb(skin, [side * 128, 125, 15], [side * 172, 225, 11]);
          shape(skin[1], 1, round(side * 180, 246, 12, 20));
        }
        const cloth = context.createLinearGradient(-90, 0, 90, 0);
        cloth.addColorStop(0, shirt[0]);
        cloth.addColorStop(0.45, shirt[1]);
        cloth.addColorStop(1, shirt[0]);
        shape(cloth, 0.6, () => {
          context.moveTo(-30, -14);
          context.quadraticCurveTo(-90, -8, -102, 14);
          context.quadraticCurveTo(-76, 80, -waist.half, waist.down);
          context.quadraticCurveTo(-waist.half - 4, 190, -hips.half, hips.down);
          context.lineTo(hips.half, hips.down);
          context.quadraticCurveTo(waist.half + 4, 190, waist.half, waist.down);
          context.quadraticCurveTo(76, 80, 102, 14);
          context.quadraticCurveTo(90, -8, 30, -14);
        });
        limb(skin, [0, -45, 19], [0, -8, 21]);
        // The head.
        context.beginPath();
        context.ellipse(0, -105, 38, 58, 0, 0, Math.PI * 2);
        context.clip();
        context.translate(0, -104);
        context.scale(0.3, 0.3);
        context.drawImage(heads, -head.x, -head.y);
        context.restore();
      }
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    {
      ...{ size: DrawnSize, bodies: DrawnBodies, sides: DrawnSides },
      ...{ portrait: [...portrait.bytes], head: DrawnFaces[0] },
    },
  );
  return { name: "drawn.png", bytes: Uint8Array.from(bytes) };
}
