import type { FolderFile } from "./folder";
import { Buffer } from "node:buffer";
import sharp from "sharp";

/** A wall of upright boards, taken from below, so that they lean in above. */

const Size = { width: 1200, height: 900 } as const;
const Boards = 12;
/** How much smaller the scene is at the top edge than in the middle. */
const Smaller = 0.15;
/** Where the slider for it makes them upright: at 1 it undoes 0.2 of that. */
export const Needed = Smaller / (1 + Smaller) / 0.2;

const at = (across: number, down: number) => {
  const scale = 1 / (1 - Smaller * down * 2);
  const [x, y] = [0.5 + across * scale, 0.5 + down * scale];
  return `${x * Size.width},${y * Size.height}`;
};

export async function drawnWall(name: string): Promise<FolderFile> {
  const boards = Array.from({ length: Boards }, (_, i) => {
    const [left, right] = [i / Boards - 0.5, (i + 0.55) / Boards - 0.5].map(
      (x) => x * 1.9,
    );
    // Far enough up and down to go past both edges.
    const corners = [
      at(left!, -1.2),
      at(right!, -1.2),
      at(right!, 0.45),
      at(left!, 0.45),
    ];
    return `<polygon points="${corners.join(" ")}" fill="#4c5a62"/>`;
  });
  const wall = `<svg xmlns="http://www.w3.org/2000/svg" width="${Size.width}" height="${Size.height}">
    <rect width="100%" height="100%" fill="#c9c2b4"/>${boards.join("")}</svg>`;
  const bytes = await sharp(Buffer.from(wall)).jpeg({ quality: 92 }).toBuffer();
  return { name, bytes };
}
