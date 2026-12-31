import type { TgpuRoot } from "typegpu";
import type { Spot } from "../graph/overlay";
import type { WorkingTexture } from "../plugin";
import type { LoadedPhoto } from "../render-engine";
import type { Framing, Size } from "./framing";
import type { ReshapeStage } from "./reshape";
import tgpu, { common, d, std } from "typegpu";
import { WorkingFormat } from "../plugin";
import { FramingSchema, placeIn, toShaderFraming } from "./framing";
import { createLensReader, LensSchema, toShaderLens } from "./lens";
import { takenPointOf } from "./reshape";
import { createRetouchStage, storedPlaceOf } from "./retouch";

/** The first step of a drawing: the photo in its frame, with its spots healed. */

/** From the upright photo to the one stored, from their middles. */
const Turn = d.struct({ x: d.vec2f, y: d.vec2f });

const intakeLayout = tgpu.bindGroupLayout({
  framing: { uniform: FramingSchema },
  turn: { uniform: Turn },
  /** For the photo as it is stored. */
  lens: { uniform: LensSchema },
  photo: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

const readPhotoAt = createLensReader((uv) => {
  "use gpu";
  return std.textureSample(intakeLayout.$.photo, intakeLayout.$.linear, uv);
});

/** Draw the part of the photo that is framed, corrected, bent and upright. */
export const intake = tgpu.fragmentFn({
  in: { uv: d.vec2f },
  out: d.vec4f,
})(({ uv }) => {
  "use gpu";
  const at = takenPointOf(placeIn(intakeLayout.$.framing, uv)).uv;
  const from = at.sub(0.5);
  const turn = intakeLayout.$.turn;
  const stored = d.vec2f(std.dot(turn.x, from), std.dot(turn.y, from));
  return readPhotoAt(intakeLayout.$.lens, stored.add(0.5));
});

/** Where steps in the upright photo go in the one stored. */
function turnOf(quarterTurns: number): d.InferInput<typeof Turn> {
  const along = (step: readonly [number, number]) => {
    const [x, y] = storedPlaceOf(quarterTurns, step);
    return d.vec2f(x - 0.5, y - 0.5);
  };
  return { x: along([1.5, 0.5]), y: along([0.5, 1.5]) };
}

const storedSize = ({ quarterTurns, width, height }: LoadedPhoto): Size =>
  quarterTurns % 2 === 1 ? { width: height, height: width } : { width, height };

const createPipeline = (root: TgpuRoot) =>
  root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: intake,
    targets: { format: WorkingFormat },
  });

const createLinear = (root: TgpuRoot) =>
  root.createSampler({
    ...{ magFilter: "linear", minFilter: "linear", mipmapFilter: "linear" },
  });

/** Where a photo is drawn, and what is healed in it. */
export interface Taken {
  readonly photo: LoadedPhoto;
  /** The part of the frame that is drawn, which is `width` pixels wide. */
  readonly framing: Framing;
  readonly width: number;
  readonly spots: readonly Spot[];
}

export function createIntakeStage(root: TgpuRoot, reshape: ReshapeStage) {
  const pipeline = createPipeline(root);
  const linear = createLinear(root);
  const turn = root.createBuffer(Turn).$usage("uniform");
  const framed = root.createBuffer(FramingSchema).$usage("uniform");
  const lens = root.createBuffer(LensSchema).$usage("uniform");
  const retouch = createRetouchStage(root, reshape);
  return (output: WorkingTexture, taken: Taken) => {
    const { photo, framing, width, spots } = taken;
    turn.write(turnOf(photo.quarterTurns));
    framed.write(toShaderFraming(framing, photo, width));
    lens.write(toShaderLens(framing.lens, storedSize(photo)));
    pipeline
      .with(
        root.createBindGroup(intakeLayout, {
          ...{ framing: framed, turn, lens, linear },
          photo: photo.view,
        }),
      )
      .with(reshape.group())
      .withColorAttachment({ view: output })
      .draw(3);
    const wanted = { ...photo, spots, photo, lens: framing.lens };
    retouch(output, wanted, framing, lens);
  };
}
