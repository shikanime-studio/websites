import type { TgpuRoot } from "typegpu";
import type { Overlay } from "../graph/overlay";
import type {
  PatchArea,
  PatchPlugin,
  Picture,
  RenderPlugin,
  WorkingTexture,
} from "../plugin";
import type { Framing, Size } from "./framing";
import type { ReshapeStage } from "./reshape";
import tgpu, { common, d, std } from "typegpu";
import { paramValues, WorkingFormat } from "../plugin";
import { FramingSchema, placeIn, toShaderFraming } from "./framing";
import { createLensReader } from "./lens";
import { takenPointOf } from "./reshape";

/**
 * Covers parts of the photo with other pictures, before all steps. A picture
 * lies on the photo as it was taken, so it follows the crop, the lens and what
 * bends the photo, and the lens is undone in it as in what is around it.
 */

/** A part that is covered, and by which overlay. */
export interface Patch {
  /** Its place among the overlays. */
  readonly index: number;
  readonly area: PatchArea;
}

/** The parts that these overlays cover, in the order they are laid. */
export function patchesOf(
  overlays: readonly Overlay[],
  plugins: readonly RenderPlugin[],
): readonly Patch[] {
  const patchers = plugins.filter(
    (plugin): plugin is PatchPlugin => plugin.kind === "patch",
  );
  return overlays.flatMap(({ modules, opacity, picture }, index) =>
    opacity === 0 || picture === undefined
      ? []
      : patchers
          .map((plugin) => plugin.area(paramValues(plugin, modules)))
          .filter((area) => area !== null)
          .map((area) => ({ index, area })),
  );
}

const Area = d.struct({ start: d.vec2f, span: d.vec2f });

const patchLayout = tgpu.bindGroupLayout({
  framing: { uniform: FramingSchema },
  area: { uniform: Area },
  below: { texture: d.texture2d(d.f32) },
  picture: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

/** Where in the picture a place of the photo is, both as fractions. */
export const placeOn = (area: d.Infer<typeof Area>, taken: d.v2f): d.v2f => {
  "use gpu";
  return taken.sub(area.start).div(area.span);
};

/** Whether a place is on the picture: 1, or else 0. */
export const isOn = (place: d.v2f): number => {
  "use gpu";
  const across = std.step(0, place.x) * std.step(place.x, 1);
  const down = std.step(0, place.y) * std.step(place.y, 1);
  return across * down;
};

/** The copy of the picture to read: a smaller one for each step. */
const copyLevel = tgpu.privateVar(d.f32);

const readPicture = createLensReader((taken) => {
  "use gpu";
  return std.textureSampleLevel(
    patchLayout.$.picture,
    patchLayout.$.linear,
    placeOn(patchLayout.$.area, taken),
    copyLevel.$,
  );
});

export const patchFragment = tgpu.fragmentFn({
  in: { uv: d.vec2f, position: d.builtin.position },
  out: d.vec4f,
})(({ uv, position }) => {
  "use gpu";
  const framing = patchLayout.$.framing;
  const below = std.textureLoad(patchLayout.$.below, d.vec2u(position.xy), 0);
  const taken = takenPointOf(placeIn(framing, uv)).uv;
  const place = placeOn(patchLayout.$.area, taken);
  const pixels = d.vec2f(std.textureDimensions(patchLayout.$.picture));
  const right = std.dpdx(place).mul(pixels);
  const down = std.dpdy(place).mul(pixels);
  copyLevel.$ = std.log2(std.max(std.length(right), std.length(down), 1));
  const color = readPicture(framing.lens, taken).xyz;
  return std.mix(below, d.vec4f(color, below.w), isOn(place));
});

/** What is drawn of the photo: see `toShaderFraming`. */
export interface PatchedPhoto {
  readonly framing: Framing;
  readonly photo: Size;
  readonly drawnWidth: number;
}

export function createPatchStage(root: TgpuRoot, reshape: ReshapeStage) {
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: patchFragment,
    targets: { format: WorkingFormat },
  });
  const framingBuffer = root.createBuffer(FramingSchema).$usage("uniform");
  const areaBuffer = root.createBuffer(Area).$usage("uniform");
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  /** The photo with the picture on it, wherever a mask is. */
  return (
    { framing, photo, drawnWidth }: PatchedPhoto,
    { left, top, width, height }: PatchArea,
    { view }: Picture,
    { below, output }: Record<"below" | "output", WorkingTexture>,
  ) => {
    framingBuffer.write(toShaderFraming(framing, photo, drawnWidth));
    areaBuffer.write({
      start: d.vec2f(left, top),
      span: d.vec2f(width, height),
    });
    const group = root.createBindGroup(patchLayout, {
      ...{ framing: framingBuffer, area: areaBuffer, linear },
      ...{ below: below.createView(d.texture2d(d.f32)), picture: view },
    });
    pipeline
      .with(group)
      .with(reshape.group())
      .withColorAttachment({ view: output })
      .draw(3);
  };
}
