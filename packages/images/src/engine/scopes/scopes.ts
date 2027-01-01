import type { TgpuRoot } from "typegpu";
import type { Rgb } from "../color-math";
import type { WorkingTexture } from "../plugin";
import { Schema } from "effect";
import tgpu, { d, std } from "typegpu";
import { hueOf, luma } from "../color-math";

/**
 * Where the colors of a frame are: by their place from left to right and their
 * level, and by their hue and saturation. Counted on the GPU for each frame.
 */

export const ScopeKindSchema = Schema.Literals(["waveform", "vectorscope"]);
export type ScopeKind = typeof ScopeKindSchema.Type;
export const ScopeKinds = ScopeKindSchema.literals;

/** Cells along each side of a scope. */
export const ScopeSize = 256;
const Cells = ScopeSize * ScopeSize;
const Channels = 3;
const Group = 16;

/**
 * The scopes that were asked for. A cell is as bright as its share of the
 * pixels, from 0 for none to 255.
 */
export interface Scopes {
  /**
   * How often each level occurs in each column of the frame: all of red, then
   * green, then blue, each in rows from level 0 up.
   */
  readonly waveform: Uint8Array | null;
  /** How often each color occurs, in rows from the lowest `chromaOf(...).y`. */
  readonly vectorscope: Uint8Array | null;
}

/**
 * How far a color is from gray, towards blue (x) and towards red (y): from -0.5
 * to 0.5, as in video. Its direction is the hue, and its length how strong it
 * is, whatever the brightness.
 */
export const chromaOf = (color: d.v3f): d.v2f => {
  "use gpu";
  const level = luma(color);
  return d.vec2f((color.z - level) / 1.8556, (color.x - level) / 1.5748);
};

/** `chromaOf` outside a shader, such as to mark a color on the scope. */
export function chromaAt(color: Rgb): { x: number; y: number } {
  const { x, y } = chromaOf(d.vec3f(...color));
  return { x, y };
}

/**
 * The hue in this direction from the middle of the scope, in turns. A wheel laid
 * out by it pulls colors the way they then go on the scope.
 */
export function hueTowards(x: number, y: number): number {
  const [red, blue] = [y * 1.5748, x * 1.8556];
  const green = -(0.2126 * red + 0.0722 * blue) / 0.7152;
  const reach = Math.max(Math.abs(red), Math.abs(green), Math.abs(blue), 1e-9);
  return hueOf(d.vec3f(red, green, blue).div(reach));
}

const last = ScopeSize - 1;

/** The row or column of a value from 0 to 1. */
export const cellOf = (value: number): number => {
  "use gpu";
  return d.u32(std.round(std.saturate(value) * last));
};

const waveformLayout = tgpu.bindGroupLayout({
  source: { texture: d.texture2d(d.f32) },
  counts: {
    storage: d.arrayOf(d.atomic(d.u32), Cells * Channels),
    access: "mutable",
  },
});

export const countLevels = tgpu.computeFn({
  workgroupSize: [Group, Group],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  const size = std.textureDimensions(waveformLayout.$.source);
  if (id.x < size.x && id.y < size.y) {
    const color = std.textureLoad(waveformLayout.$.source, id.xy, 0);
    const column = d.u32((id.x * ScopeSize) / size.x);
    const red = cellOf(color.x) * ScopeSize + column;
    const green = Cells + cellOf(color.y) * ScopeSize + column;
    const blue = Cells * 2 + cellOf(color.z) * ScopeSize + column;
    std.atomicAdd(waveformLayout.$.counts[red]!, 1);
    std.atomicAdd(waveformLayout.$.counts[green]!, 1);
    std.atomicAdd(waveformLayout.$.counts[blue]!, 1);
  }
});

/** The row or column of gray on the vectorscope, so that it has one of its own. */
export const GrayCell = ScopeSize / 2 - 1;

/** The row or column of a side of `chromaOf` on the vectorscope. */
export const chromaCellOf = (side: number): number => {
  "use gpu";
  return d.u32(std.clamp(std.round(side * 2 * GrayCell) + GrayCell, 0, last));
};

const vectorscopeLayout = tgpu.bindGroupLayout({
  source: { texture: d.texture2d(d.f32) },
  counts: {
    storage: d.arrayOf(d.atomic(d.u32), Cells),
    access: "mutable",
  },
});

export const countColors = tgpu.computeFn({
  workgroupSize: [Group, Group],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  const size = std.textureDimensions(vectorscopeLayout.$.source);
  if (id.x < size.x && id.y < size.y) {
    const color = std.textureLoad(vectorscopeLayout.$.source, id.xy, 0);
    const chroma = chromaOf(std.saturate(color.xyz));
    const cell = chromaCellOf(chroma.y) * ScopeSize + chromaCellOf(chroma.x);
    std.atomicAdd(vectorscopeLayout.$.counts[cell]!, 1);
  }
});

/**
 * How bright cells are that hold these counts, when one with a share of
 * `1 / full` of all pixels is as bright as can be. The root keeps rare colors in
 * sight, and one that occurs at all is never black.
 */
export function brightnessOf(
  counts: readonly number[] | Uint32Array,
  pixels: number,
  full: number,
): Uint8Array {
  const scale = full / Math.max(1, pixels);
  return Uint8Array.from(counts, (count) =>
    Math.ceil(255 * Math.sqrt(Math.min(1, count * scale))),
  );
}

/** Shares at which a cell is full: of a column, and of the whole frame. */
export const FullOfColumn = 24;
export const FullOfFrame = 1500;

/** Counts are read once the GPU is done, and then let go. */
const newCounts = (root: TgpuRoot, length: number) =>
  root.createBuffer(d.arrayOf(d.atomic(d.u32), length)).$usage("storage");

async function readOnce(counts: ReturnType<typeof newCounts>) {
  try {
    return await counts.read();
  } finally {
    counts.destroy();
  }
}

export function createScopesStage(root: TgpuRoot) {
  const levels = root.createComputePipeline({ compute: countLevels });
  const colors = root.createComputePipeline({ compute: countColors });

  return async (
    image: WorkingTexture,
    width: number,
    height: number,
    wanted: readonly ScopeKind[],
  ): Promise<Scopes> => {
    const source = image.createView(d.texture2d(d.f32));
    const groups = [
      Math.ceil(width / Group),
      Math.ceil(height / Group),
    ] as const;
    const pixels = width * height;

    const countWaveform = async () => {
      const counts = newCounts(root, Cells * Channels);
      levels
        .with(root.createBindGroup(waveformLayout, { source, counts }))
        .dispatchWorkgroups(...groups);
      const column = pixels / ScopeSize;
      return brightnessOf(await readOnce(counts), column, FullOfColumn);
    };
    const countVectorscope = async () => {
      const counts = newCounts(root, Cells);
      colors
        .with(root.createBindGroup(vectorscopeLayout, { source, counts }))
        .dispatchWorkgroups(...groups);
      return brightnessOf(await readOnce(counts), pixels, FullOfFrame);
    };

    // Both are sent to the GPU before the first is waited for.
    const [waveform, vectorscope] = await Promise.all([
      wanted.includes("waveform") ? countWaveform() : null,
      wanted.includes("vectorscope") ? countVectorscope() : null,
    ]);
    return { waveform, vectorscope };
  };
}
