import type { TgpuRoot } from "typegpu";
import type { WorkingTexture } from "../plugin";
import type { Histogram } from "../scopes/histogram";
import type { ScopeKind, Scopes } from "../scopes/scopes";
import tgpu, { common, d, std } from "typegpu";
import { WorkingFormat } from "../plugin";
import { Bins, scaleHistogram } from "../scopes/histogram";
import {
  brightnessOf,
  cellOf,
  chromaCellOf,
  chromaOf,
  FullOfColumn,
  FullOfFrame,
  ScopeSize,
} from "../scopes/scopes";
import { readFloats } from "./reading";

/**
 * The histogram and the scopes with WebGL. Its shaders cannot count, so this
 * takes pixels from all over the picture and counts those.
 */

/** As many as tell the same as all, and are counted between two frames. */
const Most = { width: ScopeSize * 2, height: ScopeSize * 2 } as const;

const layout = tgpu.bindGroupLayout({
  /** Pixels of the picture for each that is taken. */
  step: { uniform: d.vec2f },
  source: { texture: d.texture2d(d.f32) },
});

/** Spreads places evenly over a step, one row after the other. */
const Spread = 0.618034;

const takeSome = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const row = std.floor(position.y);
  const column = std.floor(position.x) + std.fract(row * Spread);
  const at = d.vec2u(d.vec2f(column, position.y).mul(layout.$.step));
  return std.saturate(std.textureLoad(layout.$.source, at, 0));
});

/** Pixels of four channels, each from 0 to 1. */
export interface Sample {
  readonly pixels: Float32Array;
  readonly width: number;
  readonly height: number;
}

const levelOf = (value: number) => Math.round(value * (Bins - 1));

/** How often each level occurs: red, then green, then blue. */
export function countPixelsOf({ pixels }: Sample): Uint32Array {
  const counts = new Uint32Array(Bins * 3);
  for (let at = 0; at < pixels.length; at += 4) {
    for (let channel = 0; channel < 3; channel++) {
      counts[channel * Bins + levelOf(pixels[at + channel]!)]!++;
    }
  }
  return counts;
}

/** The same in each column of the scope. */
export function countLevelsOf({ pixels, width }: Sample): Uint32Array {
  const cells = ScopeSize ** 2;
  const counts = new Uint32Array(cells * 3);
  for (let at = 0; at < pixels.length; at += 4) {
    const column = Math.floor((((at / 4) % width) * ScopeSize) / width);
    for (let channel = 0; channel < 3; channel++) {
      const row = cellOf(pixels[at + channel]!) * ScopeSize;
      counts[channel * cells + row + column]!++;
    }
  }
  return counts;
}

/** What red, green and blue each add to the chroma of a color. */
const partsOfChroma = () =>
  [d.vec3f(1, 0, 0), d.vec3f(0, 1, 0), d.vec3f(0, 0, 1)].map(chromaOf);

/** How often each color occurs. */
export function countColorsOf({ pixels }: Sample): Uint32Array {
  const counts = new Uint32Array(ScopeSize ** 2);
  const parts = partsOfChroma();
  for (let at = 0; at < pixels.length; at += 4) {
    let [x, y] = [0, 0];
    for (let channel = 0; channel < 3; channel++) {
      x += parts[channel]!.x * pixels[at + channel]!;
      y += parts[channel]!.y * pixels[at + channel]!;
    }
    counts[chromaCellOf(y) * ScopeSize + chromaCellOf(x)]!++;
  }
  return counts;
}

/** Takes pixels from a picture, in even steps across and down. */
function createSampling(root: TgpuRoot) {
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: takeSome,
    targets: { format: WorkingFormat },
  });
  const texture = root
    .createTexture({ size: [Most.width, Most.height], format: WorkingFormat })
    .$usage("render");
  const step = root.createBuffer(d.vec2f).$usage("uniform");
  return (image: WorkingTexture, across: number, down: number): Sample => {
    const width = Math.min(across, Most.width);
    const height = Math.min(down, Most.height);
    step.write(d.vec2f(across / width, down / height));
    const source = image.createView(d.texture2d(d.f32));
    pipeline
      .with(root.createBindGroup(layout, { step, source }))
      .withColorAttachment({ view: texture })
      .draw(3);
    const pixels = readFloats(root, { texture, width, height });
    return { pixels, width, height };
  };
}

interface Wanted {
  readonly histogram?: boolean | undefined;
  readonly scopes?: readonly ScopeKind[] | undefined;
}

interface Seen {
  readonly histogram: Histogram | null;
  readonly scopes: Scopes | null;
}

function scopesOf(sample: Sample, wanted: readonly ScopeKind[]): Scopes {
  const taken = sample.width * sample.height;
  const column = taken / ScopeSize;
  return {
    waveform: wanted.includes("waveform")
      ? brightnessOf(countLevelsOf(sample), column, FullOfColumn)
      : null,
    vectorscope: wanted.includes("vectorscope")
      ? brightnessOf(countColorsOf(sample), taken, FullOfFrame)
      : null,
  };
}

/** Counts what is asked of a picture. */
export function createGlCounting(root: TgpuRoot) {
  const sampling = createSampling(root);
  return async (
    image: WorkingTexture,
    { width, height }: Readonly<Record<"width" | "height", number>>,
    { histogram, scopes = [] }: Wanted,
  ): Promise<Seen> => {
    if (!histogram && scopes.length === 0) {
      return { histogram: null, scopes: null };
    }
    const sample = sampling(image, width, height);
    return {
      histogram: histogram ? scaleHistogram([...countPixelsOf(sample)]) : null,
      scopes: scopes.length > 0 ? scopesOf(sample, scopes) : null,
    };
  };
}
