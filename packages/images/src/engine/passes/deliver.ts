import type { TgpuRoot } from "typegpu";
import type { ColorSpaceId, Matrix } from "../../output/color-space";
import type { WorkingTexture } from "../plugin";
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

/** Pixels of a file, from the top left: red, green, blue and opacity. */
export type Pixels = Uint16Array<ArrayBuffer> | Float32Array<ArrayBuffer>;

/** Rows of a drawing that are read together, and what they are part of. */
const Part = d.struct({ size: d.vec2f, top: d.f32, sharpness: d.f32 });

const layout = tgpu.bindGroupLayout({
  look: { uniform: LookSchema },
  part: { uniform: Part },
  image: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

const sampleAt = (at: d.v2f): d.v4f => {
  "use gpu";
  return std.textureSampleLevel(layout.$.image, layout.$.linear, at, 0);
};

const colorAt = (position: d.v2f): d.v4f => {
  "use gpu";
  const part = layout.$.part;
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
  return d.vec4f(lookOf(layout.$.look, sharp), std.saturate(color.w));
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

/** What reads a finished drawing from the GPU, a few rows at a time. */
export function createDeliverStage(root: TgpuRoot) {
  const vertex = common.fullScreenTriangle;
  const whole = root.createRenderPipeline({
    vertex,
    fragment: deliverWhole,
    targets: { format: "rgba16uint" },
  });
  const fraction = root.createRenderPipeline({
    vertex,
    fragment: deliverFraction,
    targets: { format: "rgba32float" },
  });
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
  });
  const { device } = root;

  /**
   * `image` stays until the reader is destroyed. All that this needs of the
   * GPU is taken at once, so that what does not fit is known at once.
   */
  return (
    image: WorkingTexture,
    look: Look,
    { width, height }: Size,
  ): Reader => {
    const isFraction = look.encoding === "linear";
    const pixelBytes = isFraction ? 16 : 8;
    const rowBytes = width * pixelBytes;
    const stride = Math.ceil(rowBytes / RowStep) * RowStep;
    const rows = rowsAtATime(stride, height);
    const target = device.createTexture({
      size: [width, rows],
      format: isFraction ? "rgba32float" : "rgba16uint",
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    });
    const buffer = device.createBuffer({
      size: stride * rows,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const lookBuffer = root
      .createBuffer(LookSchema, toShaderLook(look))
      .$usage("uniform");
    const part = root.createBuffer(Part).$usage("uniform");
    const pipeline = (isFraction ? fraction : whole).with(
      root.createBindGroup(layout, {
        look: lookBuffer,
        ...{ part, linear },
        image: image.createView(d.texture2d(d.f32)),
      }),
    );
    let top = 0;

    const next = async () => {
      if (top >= height) return null;
      const count = Math.min(rows, height - top);
      part.write({
        ...{ size: d.vec2f(width, height), top },
        sharpness: look.sharpness,
      });
      pipeline.withColorAttachment({ view: target.createView() }).draw(3);
      const encoder = device.createCommandEncoder();
      encoder.copyTextureToBuffer(
        { texture: target },
        { buffer, bytesPerRow: stride },
        [width, count],
      );
      device.queue.submit([encoder.finish()]);
      top += count;
      await buffer.mapAsync(GPUMapMode.READ, 0, stride * count);
      const mapped = new Uint8Array(buffer.getMappedRange(0, stride * count));
      const bytes = new Uint8Array(rowBytes * count);
      for (let row = 0; row < count; row++) {
        const from = row * stride;
        bytes.set(mapped.subarray(from, from + rowBytes), row * rowBytes);
      }
      buffer.unmap();
      return isFraction
        ? new Float32Array(bytes.buffer)
        : new Uint16Array(bytes.buffer);
    };

    return {
      next,
      destroy() {
        target.destroy();
        buffer.destroy();
        lookBuffer.destroy();
        part.destroy();
      },
    };
  };
}
