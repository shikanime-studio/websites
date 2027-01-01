import type { TgpuRoot } from "typegpu";
import type { Graphics } from "./graphics";
import type { PhotoSource } from "./photo-source";
import type { LoadedPhoto, PhotoView } from "./render-engine";
import { d } from "typegpu";
import { createGlDemosaicStage } from "./gl/demosaic";
import { glOf } from "./gl/root";
import { fitSize } from "./graph/plan";
import { lazily } from "./lazily";
import { createDemosaicStage } from "./passes/demosaic";
import { WorkingFormat } from "./plugin";

/** A photo as the engine keeps it. Only the scope it was loaded in frees it. */
export interface HeldPhoto extends LoadedPhoto {
  readonly destroy: () => void;
}

type SourceOf<K extends PhotoSource["kind"]> = Extract<
  PhotoSource,
  { kind: K }
>;

const mipLevels = (size: readonly [number, number]) =>
  Math.floor(Math.log2(Math.max(...size))) + 1;

/** Larger than the device can hold, it is scaled on the way in. */
function uploadBitmap(
  { root, largestSide }: Graphics,
  { bitmap }: SourceOf<"bitmap">,
) {
  const { width, height } = bitmap;
  const fitted = fitSize(width, height, largestSide);
  const size = [fitted.width, fitted.height] as const;
  const texture = root
    .createTexture({
      ...{ size, format: "rgba8unorm" },
      mipLevelCount: mipLevels(size),
    })
    .$usage("sampled", "render");
  texture.write(bitmap, { fit: "stretch" });
  bitmap.close();
  texture.generateMipmaps();
  const view = texture.createView(d.texture2d(d.f32));
  return { texture, view, width, height, quarterTurns: 0 };
}

type Demosaic = ReturnType<typeof createGlDemosaicStage>;

function uploadSensor(
  root: TgpuRoot,
  demosaic: Demosaic,
  { sensor, quarterTurns }: SourceOf<"sensor">,
) {
  const { lens, crop } = sensor;
  const size = [crop.width, crop.height] as const;
  const texture = root
    .createTexture({
      ...{ size, format: WorkingFormat },
      mipLevelCount: mipLevels(size),
    })
    .$usage("sampled", "render", "storage");
  demosaic(sensor, texture);
  texture.generateMipmaps();
  const view = texture.createView(d.texture2d(d.f32));
  const isSideways = quarterTurns % 2 === 1;
  const upright = isSideways
    ? { width: crop.height, height: crop.width }
    : { width: crop.width, height: crop.height };
  return { texture, view, ...upright, quarterTurns, lens };
}

/** Puts photos on the GPU. `onGone` is told of each that is destroyed. */
export function createUpload(
  graphics: Graphics,
  onGone: (view: PhotoView) => void,
) {
  const { root } = graphics;
  const demosaic = lazily<Demosaic>(() =>
    glOf(root) ? createGlDemosaicStage(root) : createDemosaicStage(root),
  );
  return (source: PhotoSource): HeldPhoto => {
    const { texture, ...photo } =
      source.kind === "bitmap"
        ? uploadBitmap(graphics, source)
        : uploadSensor(root, demosaic(), source);
    return {
      ...{ ...photo, shortfall: source.shortfall },
      destroy: () => {
        onGone(photo.view);
        texture.destroy();
      },
    };
  };
}
