import type { TgpuRoot } from "typegpu";
import type { MemoryLimits } from "./graph/memory";
import type { WorkingTexture } from "./plugin";
import { createMemory } from "./graph/memory";
import { WorkingFormat } from "./plugin";

/** The whole photo and the part in view are drawn in turns. */
const SizesKept = 2;

/** Small pictures of its steps are drawn in between, and take little memory. */
const SmallSide = 256;
const SmallSizesKept = 4;
const isSmall = ([width, height]: readonly [number, number]) =>
  Math.max(width, height) <= SmallSide;

const PixelBytes = 8;

/**
 * Pictures of steps between two drawings. At the size of a phone they take some
 * 15 MB each, and at that of a large screen up to 80. Of a photo that is zoomed
 * in, the whole and the part in view each have a few.
 */
const PicturesKept: MemoryLimits = {
  bytes: 256 * 1024 * 1024,
  large: 6,
  small: 32,
  smallBytes: SmallSide * SmallSide * PixelBytes,
};

/** One that drawings can be made in, and looked at. */
export const createWorkingTexture = (
  root: TgpuRoot,
  size: readonly [number, number],
): WorkingTexture =>
  root
    .createTexture({ size, format: WorkingFormat })
    .$usage("sampled", "storage", "render");

interface Shelf {
  readonly size: readonly [number, number];
  readonly free: WorkingTexture[];
}

/** Working textures, handed out and taken back, for the last sizes drawn. */
export function createTexturePool(root: TgpuRoot) {
  let shelves: Shelf[] = [];
  let size: readonly [number, number] = [0, 0];
  let free: WorkingTexture[] = [];
  const drop = (shelf: Shelf) =>
    shelf.free.splice(0).forEach((texture) => texture.destroy());
  const clear = () => shelves.forEach(drop);
  return {
    resize(width: number, height: number) {
      const known = shelves.find(
        (shelf) => shelf.size[0] === width && shelf.size[1] === height,
      );
      const shelf = known ?? { size: [width, height], free: [] };
      const all = [shelf, ...shelves.filter((other) => other !== shelf)];
      const small = all.filter((one) => isSmall(one.size));
      const large = all.filter((one) => !isSmall(one.size));
      small.splice(SmallSizesKept).forEach(drop);
      large.splice(SizesKept).forEach(drop);
      shelves = [...small, ...large];
      ({ size, free } = shelf);
    },
    take(): WorkingTexture {
      return free.pop() ?? createWorkingTexture(root, size);
    },
    release(texture: WorkingTexture) {
      free.push(texture);
    },
    clear,
  };
}

/** Pictures of steps, which are destroyed once there are too many. */
export const createPictureMemory = () =>
  createMemory<WorkingTexture>({
    limits: PicturesKept,
    bytesOf: ({ props: { size } }) => size[0] * size[1] * PixelBytes,
    drop: (texture) => texture.destroy(),
  });
