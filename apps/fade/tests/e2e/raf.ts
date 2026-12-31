import type { FolderFile } from "./folder";
import {
  buildRaf,
  XTrans,
} from "../../../../packages/images/src/codec/raf/raf-fixture";
import { LensTag } from "../../../../packages/images/src/codec/raf/raf-lens";

const [width, height, black] = [120, 96, 1000];

/** Orange and blue squares, through a lens that keeps light from the corners. */
export const lensRaf = (jpeg?: Uint8Array): FolderFile => ({
  name: "lens.RAF",
  bytes: buildRaf({
    ...{ width, height, black, pattern: XTrans },
    crop: { x: 6, y: 6, width: 108, height: 72 },
    data: Uint16Array.from({ length: width * height }, (_, i) => {
      const [x, y] = [i % width, Math.floor(i / width)];
      const isOrange = (Math.floor(x / 12) + Math.floor(y / 12)) % 2 === 0;
      const color = isOrange ? [6000, 4000, 1500] : [1500, 3000, 6000];
      const distance = Math.hypot(x - 59.5, y - 41.5) / Math.hypot(54, 36);
      const seen = color[XTrans[(y % 6) * 6 + (x % 6)]!]!;
      return black + Math.round(seen * (1 - 0.5 * distance));
    }),
    ...(jpeg && { jpeg }),
    whiteBalance: [300, 300, 300],
    lens: [
      [LensTag.distortion, [0, 5000, 10_000, 0, 0]],
      [LensTag.fringe, [0, 5000, 10_000, 0, 0, 0, 0]],
      [LensTag.light, [0, 5000, 10_000, 750_000, 500_000]],
    ],
  }),
});
