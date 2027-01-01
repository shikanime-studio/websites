import type { TgpuRoot } from "typegpu";
import type { PictureLimits } from "../usual";
import type { WorkingTexture } from "./plugin";
import { createMemory } from "./graph/memory";
import { WorkingFormat } from "./plugin";

/** Of `WorkingFormat`. */
const PixelBytes = 8;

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
export function createTexturePool(
  root: TgpuRoot,
  {
    smallSide,
    sizes,
    smallSizes,
  }: Pick<PictureLimits, "smallSide" | "sizes" | "smallSizes">,
) {
  const isSmall = (shelf: Shelf) => Math.max(...shelf.size) <= smallSide;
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
      const small = all.filter(isSmall);
      const large = all.filter((one) => !isSmall(one));
      small.splice(smallSizes).forEach(drop);
      large.splice(sizes).forEach(drop);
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
export const createPictureMemory = ({
  smallSide,
  bytes,
  large,
  small,
}: Pick<PictureLimits, "smallSide" | "bytes" | "large" | "small">) =>
  createMemory<WorkingTexture>({
    limits: { bytes, large, small, smallBytes: smallSide ** 2 * PixelBytes },
    bytesOf: ({ props: { size } }) => size[0] * size[1] * PixelBytes,
    drop: (texture) => texture.destroy(),
  });
