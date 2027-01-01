import type { Page } from "@playwright/test";
import { drawnPeople, DrawnSize } from "./drawn-face";

/**
 * The drawn people again, with the back of a right hand in front of them that
 * the models take for one. It is known where its skin and its nails are.
 */

type Place = readonly [x: number, y: number];

/** Its wrist, then each finger from the thumb on. */
const Joints: readonly Place[] = [
  [650, 1000],
  ...([
    [520, 950],
    [400, 830],
    [300, 720],
    [160, 610],
  ] as const),
  ...([
    [425, 650],
    [345, 420],
    [322, 273],
    [302, 160],
  ] as const),
  ...([
    [560, 620],
    [530, 360],
    [524, 197],
    [522, 80],
  ] as const),
  ...([
    [680, 630],
    [695, 400],
    [703, 241],
    [716, 125],
  ] as const),
  ...([
    [775, 680],
    [820, 480],
    [846, 367],
    [870, 268],
  ] as const),
];
/** How wide it is around each of them. */
const Around = [
  ...[95, 80, 70, 58, 50],
  ...[60, 48, 44, 40],
  ...[60, 50, 46, 42],
  ...[58, 47, 43, 39],
  ...[50, 40, 36, 32],
];
/** Where it is in the picture, and how large. */
const Lies = { x: 415, y: 505, size: 0.36 };

const placed = ([x, y]: Place): Place => [
  (Lies.x + x * Lies.size) / DrawnSize.width,
  (Lies.y + y * Lies.size) / DrawnSize.height,
];

/** The nails of all fingers but the thumb, in the order of those. */
export const DrawnNails = [8, 12, 16, 20].map((tip) => placed(Joints[tip]!));
/** A line over the back of the hand, across a stain. */
export const Stain = { x: 585, y: 800, size: 20 } as const;
export const AcrossStain = Array.from({ length: 31 }, (_, i) =>
  placed([Stain.x + (i - 15) * 6, Stain.y]),
);

export async function drawnHand(page: Page) {
  const portrait = await drawnPeople(page);
  const bytes = await page.evaluate(
    async ({ portrait, size, lies, joints, around, stain }) => {
      const people = await createImageBitmap(
        new Blob([Uint8Array.from(portrait)]),
      );
      const canvas = new OffscreenCanvas(size.width, size.height);
      const context = canvas.getContext("2d")!;
      context.drawImage(people, 0, 0);
      context.translate(lies.x, lies.y);
      context.scale(lies.size, lies.size);
      const draw = (color: string, blur: number, path: () => void) => {
        context.filter = blur > 0 ? `blur(${blur * lies.size}px)` : "none";
        context.fillStyle = color;
        context.strokeStyle = color;
        context.beginPath();
        path();
        context.fill();
        context.filter = "none";
      };
      const round = (x: number, y: number, wide: number, high = wide) => {
        context.moveTo(x + wide, y);
        context.ellipse(x, y, wide, high, 0, 0, Math.PI * 2);
      };
      const fingers = [1, 5, 9, 13, 17].map((first) => [
        0,
        first,
        first + 1,
        first + 2,
        first + 3,
      ]);
      const at = (joint: number) => joints[joint]!;
      const bones = fingers.flatMap((finger) =>
        finger.slice(1).map((to, index) => [finger[index]!, to] as const),
      );
      const hand = (share: number) => () => {
        for (const [from, to] of bones) {
          for (let step = 0; step <= 60; step++) {
            const mix = (a: number, b: number) => a + ((b - a) * step) / 60;
            round(
              mix(at(from)[0], at(to)[0]),
              mix(at(from)[1], at(to)[1]),
              mix(around[from]!, around[to]!) * share,
            );
          }
        }
        for (let y = 1000; y < 1250; y += 5) round(655, y, 97 * share);
        for (const [index, joint] of [0, 1, 2, 5, 9, 13, 17].entries()) {
          if (index === 0) context.moveTo(...at(joint));
          else context.lineTo(...at(joint));
        }
      };
      draw("#96644e", 2, hand(1));
      draw("#d6a58a", 16, hand(0.72));
      draw("#e8bca2", 18, hand(0.35));
      // Knuckles and their creases, and what goes from there to the wrist.
      draw("#bd8a72", 9, () => {
        for (const joint of [6, 10, 14, 18, 3]) round(...at(joint), 30, 21);
      });
      for (const joint of [6, 10, 14, 18, 3]) {
        const [x, y] = at(joint);
        for (const down of [-14, -4, 7, 17]) {
          context.strokeStyle = "#a07058";
          context.lineWidth = 4;
          context.beginPath();
          context.ellipse(x, y + down, 24, 9, 0, 3.5, 5.9);
          context.stroke();
        }
      }
      for (const joint of [5, 9, 13, 17]) {
        const [x, y] = at(joint);
        context.filter = `blur(${9 * lies.size}px)`;
        context.strokeStyle = "rgb(184 128 104 / 45%)";
        context.lineWidth = 16;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(650 + (x - 650) * 0.35, 930);
        context.stroke();
        draw("rgb(244 208 184 / 65%)", 12, () => round(x, y, 30, 26));
      }
      draw("rgb(200 90 80 / 45%)", 6, () =>
        round(stain.x, stain.y, stain.size),
      );
      for (const tip of [4, 8, 12, 16, 20]) {
        const [[x, y], [fromX, fromY]] = [at(tip), at(tip - 1)];
        const long = Math.hypot(x - fromX, y - fromY);
        const turn = Math.atan2(y - fromY, x - fromX);
        context.fillStyle = "#cfa99a";
        context.beginPath();
        const wide = Math.min(long, 125) * 0.22;
        context.ellipse(x, y, long * 0.3, wide, turn, 0, Math.PI * 2);
        context.fill();
      }
      const blob = await canvas.convertToBlob({ type: "image/png" });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    {
      ...{ portrait: [...portrait.bytes], size: DrawnSize, lies: Lies },
      ...{ joints: Joints, around: Around, stain: Stain },
    },
  );
  return { name: "hand.png", bytes: Uint8Array.from(bytes) };
}
