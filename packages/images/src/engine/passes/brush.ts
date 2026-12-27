import type { TgpuRoot } from "typegpu";
import type { Size } from "./framing";
import type { Overlay, Stroke } from "../graph/overlay";
import { Equal } from "effect";
import tgpu, { d, std } from "typegpu";
import { fitSize } from "../graph/plan";

/**
 * Masks painted by hand. Each has a layer of a texture that lies over the whole
 * photo, whatever part of it is drawn. A stroke covers at least what it covered
 * before, and one that erases leaves at most what it does not cover. So the
 * order within a stroke does not matter, and a longer one is added to.
 */

/** Pixels of a mask along its longest side, unless the photo is smaller. */
const MaskSide = 4096;
const MaskFormat = "r8unorm";

/** A straight piece of a stroke. Lengths are fractions of the photo's height. */
export const PieceSchema = d.struct({
  start: d.vec2f,
  end: d.vec2f,
  radius: d.f32,
  softness: d.f32,
});
export type Piece = d.Infer<typeof PieceSchema>;

/** How much a piece covers of a place, both in photo heights. */
export const coverOf = (piece: Piece, at: d.v2f): number => {
  "use gpu";
  const along = piece.end.sub(piece.start);
  const from = at.sub(piece.start);
  const length = std.max(std.dot(along, along), 0.0000000001);
  const nearest = along.mul(std.saturate(std.dot(from, along) / length));
  const away = std.length(from.sub(nearest)) / std.max(piece.radius, 0.0001);
  const softness = std.max(piece.softness, 0.0001);
  return 1 - std.smoothstep(1 - softness, 1, away);
};

/** The pieces between the points of a stroke, or a dot for a single one. */
export function piecesOf(
  { points, size: radius, softness }: Stroke,
  aspect: number,
): Piece[] {
  const places = Array.from({ length: Math.floor(points.length / 2) }, (_, i) =>
    d.vec2f(points[i * 2]! * aspect, points[i * 2 + 1]!),
  );
  return places.slice(0, Math.max(1, places.length - 1)).map((start, i) => ({
    ...{ start, end: places[i + 1] ?? start },
    ...{ radius, softness },
  }));
}

/** What is left to paint, or `null` when it has to start over. */
export function strokesToAdd(
  painted: readonly Stroke[],
  wanted: readonly Stroke[],
): readonly Stroke[] | null {
  if (painted.length > wanted.length) return null;
  const last = painted.length - 1;
  for (const [i, before] of painted.entries()) {
    const after = wanted[i]!;
    if (Equal.equals(before, after)) continue;
    const { points, ...brush } = before;
    const { points: longer, ...sameBrush } = after;
    const isLonger =
      i === last &&
      Equal.equals(brush, sameBrush) &&
      points.every((value, j) => value === longer[j]);
    if (!isLonger) return null;
    // From the last point it had, to where it goes now.
    const rest = longer.slice(Math.max(0, points.length - 2));
    return [{ ...after, points: rest }, ...wanted.slice(i + 1)];
  }
  return wanted.slice(painted.length);
}

const layout = tgpu.bindGroupLayout({
  pieces: { storage: d.arrayOf(PieceSchema) },
  aspect: { uniform: d.f32 },
});

const Corners = [
  d.vec2f(-1, -1),
  d.vec2f(1, -1),
  d.vec2f(-1, 1),
  d.vec2f(-1, 1),
  d.vec2f(1, -1),
  d.vec2f(1, 1),
];
const corners = tgpu.const(d.arrayOf(d.vec2f, 6), Corners);

/** A box around each piece. */
export const strokeVertex = tgpu.vertexFn({
  in: { vertex: d.builtin.vertexIndex, index: d.builtin.instanceIndex },
  out: {
    position: d.builtin.position,
    at: d.vec2f,
    index: d.interpolate("flat", d.u32),
  },
})(({ vertex, index }) => {
  "use gpu";
  const piece = layout.$.pieces[index]!;
  const low = std.min(piece.start, piece.end).sub(piece.radius);
  const high = std.max(piece.start, piece.end).add(piece.radius);
  const corner = corners.$[vertex]!.mul(0.5).add(0.5);
  const at = std.mix(low, high, corner);
  const uv = at.div(d.vec2f(layout.$.aspect, 1));
  return {
    position: d.vec4f(uv.x * 2 - 1, 1 - uv.y * 2, 0, 1),
    at,
    index,
  };
});

const strokeIn = { at: d.vec2f, index: d.interpolate("flat", d.u32) };

export const paintFragment = tgpu.fragmentFn({ in: strokeIn, out: d.vec4f })(
  ({ at, index }) => {
    "use gpu";
    return d.vec4f(coverOf(layout.$.pieces[index]!, at));
  },
);
export const eraseFragment = tgpu.fragmentFn({ in: strokeIn, out: d.vec4f })(
  ({ at, index }) => {
    "use gpu";
    return d.vec4f(1 - coverOf(layout.$.pieces[index]!, at));
  },
);

/** The masks of one stack of overlays, kept for the next frame. */
export function createBrushStage(root: TgpuRoot) {
  const pipelineOf = (
    fragment: typeof paintFragment,
    operation: "max" | "min",
  ) => {
    const keep = { srcFactor: "one", dstFactor: "one", operation } as const;
    return root.createRenderPipeline({
      vertex: strokeVertex,
      fragment,
      targets: { format: MaskFormat, blend: { color: keep, alpha: keep } },
    });
  };
  const paint = pipelineOf(paintFragment, "max");
  const erase = pipelineOf(eraseFragment, "min");
  const aspect = root.createBuffer(d.f32).$usage("uniform");

  const newMasks = ({ width, height }: Size, layers: number) =>
    root
      .createTexture({
        size: [width, height, layers],
        format: MaskFormat,
      })
      .$usage("sampled", "render");
  let size: Size = { width: 1, height: 1 };
  let masks = newMasks(size, 1);
  /** What is on each layer. */
  let painted: ReadonlyArray<readonly Stroke[]> = [[]];

  function addTo(layer: number, strokes: readonly Stroke[]) {
    const view = masks.createView("render", {
      baseArrayLayer: layer,
      arrayLayerCount: 1,
    });
    for (const stroke of strokes) {
      const pieces = piecesOf(stroke, size.width / size.height);
      const buffer = root
        .createBuffer(d.arrayOf(PieceSchema, pieces.length), pieces)
        .$usage("storage");
      (stroke.erase ? erase : paint)
        .with(root.createBindGroup(layout, { pieces: buffer, aspect }))
        .withColorAttachment({ view, loadOp: "load", storeOp: "store" })
        .draw(6, pieces.length);
      buffer.destroy();
    }
  }

  /** An empty texture for as many masks. A new one is all zeros. */
  function startOver(wanted: Size, layers: number) {
    masks.destroy();
    size = wanted;
    masks = newMasks(size, layers);
    painted = Array.from<readonly Stroke[]>({ length: layers }).fill([]);
    aspect.write(size.width / size.height);
  }

  return {
    /** Paint what is new. Answers with the layer of each overlay. */
    update(photo: Size, overlays: readonly Overlay[]): number[] {
      const wanted = overlays.flatMap(({ mask }) =>
        mask.kind === "brush" ? [mask.strokes] : [],
      );
      if (wanted.length > 0) {
        const fitted = fitSize(photo.width, photo.height, MaskSide);
        const canStay =
          wanted.length <= painted.length && Equal.equals(size, fitted);
        const added = wanted.map((strokes, layer) =>
          canStay ? strokesToAdd(painted[layer]!, strokes) : strokes,
        );
        if (!canStay || added.includes(null)) {
          startOver(fitted, wanted.length);
          wanted.forEach((strokes, layer) => addTo(layer, strokes));
        } else {
          added.forEach((strokes, layer) => addTo(layer, strokes!));
        }
        painted = [...wanted, ...painted.slice(wanted.length)];
      }
      let next = 0;
      return overlays.map(({ mask }) => (mask.kind === "brush" ? next++ : 0));
    },
    view: () => masks.createView(d.texture2dArray(d.f32)),
  };
}
