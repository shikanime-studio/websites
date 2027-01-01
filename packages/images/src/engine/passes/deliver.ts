import type { TgpuRoot } from "typegpu";
import type { ColorSpaceId, Matrix } from "../../output/color-space";
import type { DrawnWatermark } from "../../output/watermark-drawing";
import type { WorkingTexture } from "../plugin";
import type { PhotoView } from "../render-engine";
import type { Size } from "./framing";
import tgpu, { common, d, std } from "typegpu";
import { colorSpaces, fromSrgb } from "../../output/color-space";
import { decodeSrgb, encodeSrgb, luma } from "../color-math";

/**
 * The last step of an export: from the picture as it is edited to the numbers
 * of a file, in the colors of that file. A screen shows 256 levels of each
 * color up to white, and a file can hold more, so none of it goes through a
 * canvas.
 */

/** How the light of a pixel becomes a number. */
export type Encoding =
  /** Up to white, along the curve of the space. */
  | "standard"
  /** Light as it is in nature, up to 10,000 nits (SMPTE ST 2084). */
  | "pq"
  /** Light as it is, where 1 is white. */
  | "linear"
  /** How many stops the light is above what a standard photo shows of it. */
  | "gain";

export interface Look {
  readonly space: ColorSpaceId;
  readonly encoding: Encoding;
  /** Stops above white after which light is cut off. */
  readonly headroom: number;
  /** How much of what a pixel differs from those around it is added to it. */
  readonly sharpness: number;
}

/** How bright white is when light is kept as it is in nature (BT.2408). */
export const WhiteNits = 203;
const PqNits = 10_000;
/** Added on both sides of a gain, so that black has one too. */
export const GainOffset = 1 / 64;

const Encodings = { srgb: 0, gamma: 1, pq: 2, linear: 3, gain: 4 } as const;

export const LookSchema = d.struct({
  toRed: d.vec3f,
  encoding: d.u32,
  toGreen: d.vec3f,
  gamma: d.f32,
  toBlue: d.vec3f,
  headroom: d.f32,
});

export function toShaderLook({
  space,
  encoding,
  headroom,
}: Look): d.Infer<typeof LookSchema> {
  const { curve } = colorSpaces[space];
  const own = curve === "srgb" ? "srgb" : "gamma";
  const [red, green, blue]: Matrix = fromSrgb(space);
  return {
    toRed: d.vec3f(...red),
    toGreen: d.vec3f(...green),
    toBlue: d.vec3f(...blue),
    encoding: Encodings[encoding === "standard" ? own : encoding],
    gamma: curve === "srgb" ? 1 : curve.gamma,
    headroom,
  };
}

/** Light, as a share of 10,000 nits, to the number it has in a file. */
export const encodePq = (light: d.v3f): d.v3f => {
  "use gpu";
  const powered = std.pow(std.saturate(light), d.vec3f(0.1593017578125));
  return std.pow(
    powered.mul(18.8515625).add(0.8359375).div(powered.mul(18.6875).add(1)),
    d.vec3f(78.84375),
  );
};

/** A color as it is edited, to the numbers of a file. */
export const lookOf = (
  look: d.Infer<typeof LookSchema>,
  color: d.v3f,
): d.v3f => {
  "use gpu";
  const source = decodeSrgb(color);
  const light = std.clamp(
    d.vec3f(
      std.dot(look.toRed, source),
      std.dot(look.toGreen, source),
      std.dot(look.toBlue, source),
    ),
    d.vec3f(0),
    d.vec3f(std.exp2(look.headroom)),
  );
  if (look.encoding === Encodings.linear) {
    return light;
  }
  if (look.encoding === Encodings.pq) {
    return encodePq(light.mul(WhiteNits / PqNits));
  }
  const shown = std.saturate(light);
  if (look.encoding === Encodings.gain) {
    const stops = std.log2(light.add(GainOffset).div(shown.add(GainOffset)));
    return std.saturate(stops.div(look.headroom));
  }
  if (look.encoding === Encodings.gamma) {
    return std.pow(shown, d.vec3f(1 / look.gamma));
  }
  return std.saturate(encodeSrgb(shown));
};

/** The most that a pixel is made brighter or darker, so that edges get no halo. */
const MostSharpening = 0.1;

/** A color that differs more from `around`, in brightness and not in hue. */
export const sharpen = (
  color: d.v3f,
  around: d.v3f,
  sharpness: number,
): d.v3f => {
  "use gpu";
  const added = luma(color.sub(around)) * sharpness;
  return color.add(std.clamp(added, -MostSharpening, MostSharpening));
};

/** What a watermark leaves of a color, which it lies over. */
export const lay = (color: d.v4f, over: d.v4f): d.v4f => {
  "use gpu";
  if (over.w <= 0) {
    return d.vec4f(color);
  }
  const behind = color.w * (1 - over.w);
  const opacity = over.w + behind;
  // Its colors are multiplied by its opacity already.
  return d.vec4f(over.xyz.add(color.xyz.mul(behind)).div(opacity), opacity);
};

/** Pixels of a file, from the top left: red, green, blue and opacity. */
export type Pixels = Uint16Array<ArrayBuffer> | Float32Array<ArrayBuffer>;

/** Rows of a drawing that are read together, and what they are part of. */
const Part = d.struct({ size: d.vec2f, top: d.f32, sharpness: d.f32 });

/** Where the watermark is, in shares of the photo. */
const Cover = d.struct({ start: d.vec2f, size: d.vec2f });

export const deliverLayout = tgpu.bindGroupLayout({
  cover: { uniform: Cover },
  watermark: { texture: d.texture2d(d.f32) },
  look: { uniform: LookSchema },
  part: { uniform: Part },
  image: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

const sampleAt = (at: d.v2f): d.v4f => {
  "use gpu";
  return std.textureSampleLevel(
    deliverLayout.$.image,
    deliverLayout.$.linear,
    at,
    0,
  );
};

const watermarkAt = (at: d.v2f): d.v4f => {
  "use gpu";
  const cover = deliverLayout.$.cover;
  const uv = at.sub(cover.start).div(cover.size);
  if (std.any(std.lt(uv, d.vec2f(0))) || std.any(std.gt(uv, d.vec2f(1)))) {
    return d.vec4f(0);
  }
  return std.textureSampleLevel(
    deliverLayout.$.watermark,
    deliverLayout.$.linear,
    uv,
    0,
  );
};

const colorAt = (position: d.v2f): d.v4f => {
  "use gpu";
  const part = deliverLayout.$.part;
  const at = position.add(d.vec2f(0, part.top)).div(part.size);
  const color = sampleAt(at);
  const x = d.vec2f(1 / part.size.x, 0);
  const y = d.vec2f(0, 1 / part.size.y);
  const around = sampleAt(at.sub(x))
    .add(sampleAt(at.add(x)))
    .add(sampleAt(at.sub(y)))
    .add(sampleAt(at.add(y)))
    .div(4);
  const sharp = sharpen(color.xyz, around.xyz, part.sharpness);
  const laid = lay(d.vec4f(sharp, std.saturate(color.w)), watermarkAt(at));
  return d.vec4f(lookOf(deliverLayout.$.look, laid.xyz), laid.w);
};

export const deliverWhole = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4u,
})(({ position }) => {
  "use gpu";
  return d.vec4u(std.round(colorAt(position.xy).mul(65535)));
});

export const deliverFraction = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  return colorAt(position.xy);
});

/** The most rows and bytes that are read at a time. */
const MostRows = 256;
const MostBytes = 2 ** 25;
/** Rows of a texture that is copied begin at multiples of this. */
const RowStep = 256;

export const rowsAtATime = (rowBytes: number, height: number): number =>
  Math.max(1, Math.min(MostRows, height, Math.floor(MostBytes / rowBytes)));

export interface Reader {
  /** The rows from there on; fewer than usual at the end, `null` after it. */
  readonly next: () => Promise<Pixels | null>;
  readonly destroy: () => void;
}

/** A watermark on the GPU, for a photo of one size. */
export interface LaidWatermark {
  readonly view: GPUTextureView | PhotoView;
  readonly cover: d.InferInput<typeof Cover>;
  readonly destroy: () => void;
}

/** Nothing to see, all over the photo. */
function createEmpty(device: GPUDevice): LaidWatermark {
  const texture = device.createTexture({
    size: [1, 1],
    format: "rgba8unorm",
    usage: GPUTextureUsage.TEXTURE_BINDING,
  });
  return {
    view: texture.createView(),
    cover: { start: d.vec2f(0), size: d.vec2f(1) },
    destroy: () => texture.destroy(),
  };
}

/** Where a part of a photo is, in shares of it. */
export const coverFor = (
  { left, top, width, height }: DrawnWatermark["area"],
  photo: Size,
): LaidWatermark["cover"] => ({
  start: d.vec2f(left / photo.width, top / photo.height),
  size: d.vec2f(width / photo.width, height / photo.height),
});

/** Puts a watermark on the GPU, until its texture is destroyed. */
export function uploadWatermark(
  device: GPUDevice,
  { canvas, area }: DrawnWatermark,
  photo: Size,
): LaidWatermark {
  const { width, height } = area;
  const texture = device.createTexture({
    size: [width, height],
    format: "rgba8unorm",
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture(
    { source: canvas },
    { texture, premultipliedAlpha: true },
    [width, height],
  );
  return {
    view: texture.createView(),
    cover: coverFor(area, photo),
    destroy: () => texture.destroy(),
  };
}

/** Rows as they are in a texture, and as they are copied out of it. */
interface Rows {
  readonly size: Size;
  /** Bytes of a row, and from where one begins to where the next does. */
  readonly bytes: number;
  readonly stride: number;
  /** How many are read at a time. */
  readonly count: number;
}

function rowsOf(size: Size, pixelBytes: number): Rows {
  const bytes = size.width * pixelBytes;
  const stride = Math.ceil(bytes / RowStep) * RowStep;
  return { size, bytes, stride, count: rowsAtATime(stride, size.height) };
}

/** A pipeline for each kind of number that a file holds. */
function createPipelines(root: TgpuRoot) {
  const vertex = common.fullScreenTriangle;
  return {
    whole: root.createRenderPipeline({
      vertex,
      fragment: deliverWhole,
      targets: { format: "rgba16uint" },
    }),
    fraction: root.createRenderPipeline({
      vertex,
      fragment: deliverFraction,
      targets: { format: "rgba32float" },
    }),
  };
}

/** Where rows are drawn, and where they are read from. */
const createTargets = (
  device: GPUDevice,
  { size, stride, count }: Rows,
  format: GPUTextureFormat,
) => ({
  target: device.createTexture({
    size: [size.width, count],
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  }),
  buffer: device.createBuffer({
    size: stride * count,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  }),
});

type Targets = ReturnType<typeof createTargets>;

/** Copies the rows that were drawn to where they can be read. */
function copyRows(
  device: GPUDevice,
  { target, buffer }: Targets,
  { size, stride }: Rows,
  count: number,
) {
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer(
    { texture: target },
    { buffer, bytesPerRow: stride },
    [size.width, count],
  );
  device.queue.submit([encoder.finish()]);
}

/** The rows, without what is between them in the buffer. */
async function takeRows(
  buffer: GPUBuffer,
  { bytes, stride }: Rows,
  count: number,
): Promise<ArrayBuffer> {
  await buffer.mapAsync(GPUMapMode.READ, 0, stride * count);
  const mapped = new Uint8Array(buffer.getMappedRange(0, stride * count));
  const packed = new Uint8Array(bytes * count);
  for (let row = 0; row < count; row++) {
    const from = row * stride;
    packed.set(mapped.subarray(from, from + bytes), row * bytes);
  }
  buffer.unmap();
  return packed.buffer;
}

/** What the shader is told: the look, where the watermark is, and the rows. */
export const createTold = (
  root: TgpuRoot,
  look: Look,
  cover: LaidWatermark["cover"],
) => ({
  look: root.createBuffer(LookSchema, toShaderLook(look)).$usage("uniform"),
  cover: root.createBuffer(Cover, cover).$usage("uniform"),
  part: root.createBuffer(Part).$usage("uniform"),
});

export const Linear = { magFilter: "linear", minFilter: "linear" } as const;

/** What reads a finished drawing from the GPU, a few rows at a time. */
export function createDeliverStage(root: TgpuRoot) {
  const { device } = root;
  const pipelines = createPipelines(root);
  const linear = root.createSampler(Linear);
  const empty = createEmpty(device);

  /**
   * `image` stays until the reader is destroyed. All that this needs of the
   * GPU is taken at once, so that what does not fit is known at once.
   */
  return (
    image: WorkingTexture,
    look: Look,
    size: Size,
    { view, cover }: LaidWatermark = empty,
  ): Reader => {
    const isFraction = look.encoding === "linear";
    const rows = rowsOf(size, isFraction ? 16 : 8);
    const format = isFraction ? "rgba32float" : "rgba16uint";
    const targets = createTargets(device, rows, format);
    const { target, buffer } = targets;
    const told = createTold(root, look, cover);
    const group = root.createBindGroup(deliverLayout, {
      ...{ ...told, linear, watermark: view },
      image: image.createView(d.texture2d(d.f32)),
    });
    const pipeline = pipelines[isFraction ? "fraction" : "whole"].with(group);
    const drawFrom = (top: number) => {
      const { sharpness } = look;
      told.part.write({
        size: d.vec2f(size.width, size.height),
        top,
        sharpness,
      });
      pipeline.withColorAttachment({ view: target.createView() }).draw(3);
    };
    let top = 0;
    return {
      async next() {
        if (top >= size.height) return null;
        const count = Math.min(rows.count, size.height - top);
        drawFrom(top);
        copyRows(device, targets, rows, count);
        top += count;
        const taken = await takeRows(buffer, rows, count);
        return isFraction ? new Float32Array(taken) : new Uint16Array(taken);
      },
      destroy() {
        const { look, cover, part } = told;
        [target, buffer, look, cover, part].forEach((held) => held.destroy());
      },
    };
  };
}
