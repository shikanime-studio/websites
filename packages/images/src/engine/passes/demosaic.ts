import type { RenderFlag, StorageFlag, TgpuRoot, TgpuTexture } from "typegpu";
import type { SensorImage } from "../../codec/sensor/sensor";
import tgpu, { d, std } from "typegpu";
import { Cfa } from "../../codec/sensor/sensor";
import { encodeSrgb } from "../color-math";
import { WorkingFormat } from "../plugin";

/**
 * Turns sensor data, where each pixel measured one color, into a color image.
 *
 * Works on any 6 by 6 pattern, so X-Trans and Bayer (which repeats three times
 * in it) share the code. Green is measured most often and carries the detail:
 * it is completed first, following edges. Red and blue are then interpolated as
 * their difference from green, which varies slowly. What the edges still get
 * wrong shows as specks of color, which a median of those differences removes.
 */

/** How the kernels read the sensor: textures on the GPU, arrays in tests. */
export interface SensorReader {
  /** The measured value, balanced, from 0 to 1 and over. */
  readonly value: (x: number, y: number) => number;
  /** Which color was measured there. */
  readonly color: (x: number, y: number) => number;
  readonly size: () => d.v2i;
}

const Reach = 2;
/** How far a green next to red and blue detail follows it. */
const Refinement = 0.6;

export function createDemosaicKernels(sensor: SensorReader) {
  const isInside = (x: number, y: number): boolean => {
    "use gpu";
    const size = sensor.size();
    return x >= 0 && y >= 0 && x < size.x && y < size.y;
  };

  /** Green at a pixel, measured or estimated from the closest measurements. */
  const green = (x: number, y: number): number => {
    "use gpu";
    if (sensor.color(x, y) === Cfa.green) {
      return sensor.value(x, y);
    }
    // Green on each side: up, down, left and right, at distance 1 or 2.
    // A pair that agrees lies along an edge, one that differs crosses it.
    let sum = d.f32(0);
    let weights = d.f32(0);
    for (let axis = 0; axis < 2; axis++) {
      let total = d.f32(0);
      let weight = d.f32(0);
      let lowest = d.f32(1e6);
      let highest = d.f32(-1e6);
      for (let step = -Reach; step <= Reach; step++) {
        const nx = x + std.select(step, 0, axis === 1);
        const ny = y + std.select(0, step, axis === 1);
        if (isInside(nx, ny)) {
          if (sensor.color(nx, ny) === Cfa.green) {
            const near = std.select(d.f32(0.25), d.f32(1), std.abs(step) === 1);
            const value = sensor.value(nx, ny);
            total += value * near;
            weight += near;
            lowest = std.min(lowest, value);
            highest = std.max(highest, value);
          }
        }
      }
      if (weight > 0) {
        const difference = highest - lowest + 0.002;
        const trust = std.min(weight, 1) / (difference * difference);
        sum += (total / weight) * trust;
        weights += trust;
      }
    }
    return sum / std.max(weights, 1e-9);
  };

  return { green, isInside };
}

/**
 * A measured red or blue also tells about green there: the difference its
 * neighbours agree on, taken off, gives detail the greens around missed.
 */
const withMeasured = (
  own: number,
  value: number,
  green: number,
  redOver: number,
  blueOver: number,
): d.v3f => {
  "use gpu";
  if (own === Cfa.green) {
    return d.vec3f(green + redOver, green, green + blueOver);
  }
  const over = std.select(blueOver, redOver, own === Cfa.red);
  const refined = std.max(0, std.mix(green, value - over, Refinement));
  if (own === Cfa.red) {
    return d.vec3f(value, refined, refined + blueOver);
  }
  return d.vec3f(refined + redOver, refined, value);
};

/** Red and blue, once green is known everywhere. */
export function createChromaKernel(
  sensor: SensorReader,
  greenAt: (x: number, y: number) => number,
) {
  const { isInside } = createDemosaicKernels(sensor);

  return (x: number, y: number): d.v3f => {
    "use gpu";
    const center = greenAt(x, y);
    // Per color: the sum of differences from green, and of their weights.
    let red = d.vec2f(0);
    let blue = d.vec2f(0);
    for (let dy = -Reach; dy <= Reach; dy++) {
      for (let dx = -Reach; dx <= Reach; dx++) {
        if (isInside(x + dx, y + dy)) {
          const measured = sensor.color(x + dx, y + dy);
          const isSelf = dx === 0 && dy === 0;
          if (measured !== Cfa.green && !isSelf) {
            const near = greenAt(x + dx, y + dy);
            const distance = d.f32(dx * dx + dy * dy);
            const change = std.abs(near - center);
            const weight = std.exp(-distance / 2) / (0.01 + change);
            const difference = sensor.value(x + dx, y + dy) - near;
            const term = d.vec2f(difference * weight, weight);
            if (measured === Cfa.red) {
              red = red.add(term);
            } else {
              blue = blue.add(term);
            }
          }
        }
      }
    }
    return withMeasured(
      sensor.color(x, y),
      sensor.value(x, y),
      center,
      red.x / std.max(red.y, 1e-9),
      blue.x / std.max(blue.y, 1e-9),
    );
  };
}

const WindowSize = (2 * Reach + 1) ** 2;

/** Keeps the color of near-black pixels, which is mostly noise, from counting. */
const Darkest = 0.01;

/** Take the color of a pixel from its surroundings, and keep its brightness. */
export function createSpeckleKernel(imageAt: (x: number, y: number) => d.v3f) {
  const brightness = (color: d.v3f): number => {
    "use gpu";
    return std.dot(color, d.vec3f(0.25, 0.5, 0.25));
  };

  /**
   * How far red and blue are from green, for its brightness: a shadow next to
   * a light has the same color but a smaller difference.
   */
  const colorfulness = (color: d.v3f): d.v2f => {
    "use gpu";
    return color.xz.sub(color.y).div(brightness(color) + Darkest);
  };

  return (x: number, y: number): d.v3f => {
    "use gpu";
    const center = imageAt(x, y);
    const window = d.arrayOf(d.vec2f, WindowSize)();
    let low = colorfulness(center);
    let high = colorfulness(center);
    let count = d.i32(0);
    for (let dy = -Reach; dy <= Reach; dy++) {
      for (let dx = -Reach; dx <= Reach; dx++) {
        const difference = colorfulness(imageAt(x + dx, y + dy));
        window[count] = d.vec2f(difference);
        low = std.min(low, difference);
        high = std.max(high, difference);
        count += 1;
      }
    }
    // The median, by halving the range it is in: sorting would cost far more.
    for (let step = 0; step < 8; step++) {
      const middle = low.add(high).mul(0.5);
      let below = d.vec2f(0);
      for (let i = 0; i < WindowSize; i++) {
        const isBelow = std.lt(window[i]!, middle);
        below = below.add(std.select(d.vec2f(0), d.vec2f(1), isBelow));
      }
      const isLower = std.gt(below, d.vec2f((WindowSize - 1) / 2));
      low = std.select(middle, low, isLower);
      high = std.select(high, middle, isLower);
    }
    const bright = brightness(center);
    const median = low.add(high).mul(0.5 * (bright + Darkest));
    const colored = d.vec3f(median.x, 0, median.y);
    return colored.add(bright - brightness(colored));
  };
}

const Uniforms = d.struct({
  balance: d.vec3f,
  black: d.f32,
  /** Camera colors to linear sRGB, by row. */
  toRed: d.vec3f,
  range: d.f32,
  toGreen: d.vec3f,
  toBlue: d.vec3f,
  crop: d.vec2u,
});

export const sensorLayout = tgpu.bindGroupLayout({
  uniforms: { uniform: Uniforms },
  pattern: { storage: d.arrayOf(d.u32, 36) },
  sensor: { texture: d.texture2d(d.u32) },
});
const greenLayout = tgpu.bindGroupLayout({
  green: { storageTexture: d.textureStorage2d("r32float", "write-only") },
});
export const colorLayout = tgpu.bindGroupLayout({
  green: { texture: d.texture2d(d.f32), sampleType: "unfilterable-float" },
});
const cameraLayout = tgpu.bindGroupLayout({
  camera: { storageTexture: d.textureStorage2d(WorkingFormat, "write-only") },
});

export const finishLayout = tgpu.bindGroupLayout({
  camera: { texture: d.texture2d(d.f32) },
});
const imageLayout = tgpu.bindGroupLayout({
  image: { storageTexture: d.textureStorage2d(WorkingFormat, "write-only") },
});

const colorAt = (x: number, y: number): number => {
  "use gpu";
  return sensorLayout.$.pattern[d.u32((y % 6) * 6 + (x % 6))]!;
};

const sensorReader: SensorReader = {
  color: colorAt,
  value: (x, y) => {
    "use gpu";
    const uniforms = sensorLayout.$.uniforms;
    const raw = std.textureLoad(sensorLayout.$.sensor, d.vec2i(x, y), 0).x;
    const level = std.max(0, d.f32(raw) - uniforms.black) / uniforms.range;
    return level * uniforms.balance[colorAt(x, y)]!;
  },
  size: () => {
    "use gpu";
    return d.vec2i(std.textureDimensions(sensorLayout.$.sensor));
  },
};

/** Green at a pixel of the sensor. */
export const { green: greenAt } = createDemosaicKernels(sensorReader);
/** All colors at a pixel of the sensor, once green is known. */
export const chromaAt = createChromaKernel(sensorReader, (x, y) => {
  "use gpu";
  return std.textureLoad(colorLayout.$.green, d.vec2i(x, y), 0).x;
});

const Group = 8;

export const greenPass = tgpu.computeFn({
  workgroupSize: [Group, Group],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  const size = std.textureDimensions(sensorLayout.$.sensor);
  if (id.x < size.x && id.y < size.y) {
    const value = greenAt(d.i32(id.x), d.i32(id.y));
    std.textureStore(greenLayout.$.green, id.xy, d.vec4f(value, 0, 0, 1));
  }
});

export const colorPass = tgpu.computeFn({
  workgroupSize: [Group, Group],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  const size = std.textureDimensions(cameraLayout.$.camera);
  if (id.x < size.x && id.y < size.y) {
    const at = d.vec2i(id.xy.add(sensorLayout.$.uniforms.crop));
    const color = d.vec4f(chromaAt(at.x, at.y), 1);
    std.textureStore(cameraLayout.$.camera, id.xy, color);
  }
});

const speckle = createSpeckleKernel((x, y) => {
  "use gpu";
  const last = d.vec2i(std.textureDimensions(finishLayout.$.camera)).sub(1);
  const at = std.clamp(d.vec2i(x, y), d.vec2i(0), last);
  return std.textureLoad(finishLayout.$.camera, at, 0).xyz;
});

/** A pixel of the photo, in the colors that are edited. */
export const finishedAt = (x: number, y: number): d.v4f => {
  "use gpu";
  const uniforms = sensorLayout.$.uniforms;
  // A channel that is full stays full: past 1 the others would tint it.
  const camera = std.saturate(speckle(x, y));
  const linear = d.vec3f(
    std.dot(uniforms.toRed, camera),
    std.dot(uniforms.toGreen, camera),
    std.dot(uniforms.toBlue, camera),
  );
  return d.vec4f(encodeSrgb(linear), 1);
};

export const finishPass = tgpu.computeFn({
  workgroupSize: [Group, Group],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  const size = std.textureDimensions(imageLayout.$.image);
  if (id.x < size.x && id.y < size.y) {
    const color = finishedAt(d.i32(id.x), d.i32(id.y));
    std.textureStore(imageLayout.$.image, id.xy, color);
  }
});

/** What the shaders have to know of a sensor. */
function uniformsOf(sensor: SensorImage): d.Infer<typeof Uniforms> {
  const { whiteBalance, colorMatrix, black, white, crop } = sensor;
  // The smallest gain is 1, so that every channel can reach white.
  const lowest = Math.min(...whiteBalance);
  const [r, g, b] = whiteBalance;
  const cell = (i: number) => colorMatrix[i] ?? 0;
  const row = (i: number) =>
    d.vec3f(cell(i * 3), cell(i * 3 + 1), cell(i * 3 + 2));
  return {
    balance: d.vec3f(r / lowest, g / lowest, b / lowest),
    black,
    range: white - black,
    ...{ toRed: row(0), toGreen: row(1), toBlue: row(2) },
    crop: d.vec2u(crop.x, crop.y),
  };
}

/** A sensor image on the GPU, for as long as it is drawn. */
export function sendSensor(root: TgpuRoot, sensor: SensorImage) {
  const raw = root
    .createTexture({
      size: [sensor.width, sensor.height],
      format: "r16uint",
    })
    .$usage("sampled");
  raw.write(sensor.data);
  const uniforms = root
    .createBuffer(Uniforms, uniformsOf(sensor))
    .$usage("uniform");
  const pattern = root
    .createBuffer(d.arrayOf(d.u32, 36), [...sensor.pattern])
    .$usage("storage");
  return {
    group: root.createBindGroup(sensorLayout, {
      uniforms,
      pattern,
      sensor: raw,
    }),
    destroy: () => [raw, uniforms, pattern].forEach((it) => it.destroy()),
  };
}

/** What one step leaves for the next. */
function createSteps(root: TgpuRoot, { width, height, crop }: SensorImage) {
  const greens = root
    .createTexture({ size: [width, height], format: "r32float" })
    .$usage("sampled", "storage");
  const camera = root
    .createTexture({
      size: [crop.width, crop.height],
      format: WorkingFormat,
    })
    .$usage("sampled", "storage");
  return {
    greens,
    camera,
    destroy: () => [greens, camera].forEach((it) => it.destroy()),
  };
}

const groupsOf = ({ width, height }: { width: number; height: number }) =>
  [Math.ceil(width / Group), Math.ceil(height / Group)] as const;

export function createDemosaicStage(root: TgpuRoot) {
  const greenPipeline = root.createComputePipeline({ compute: greenPass });
  const colorPipeline = root.createComputePipeline({ compute: colorPass });
  const finishPipeline = root.createComputePipeline({ compute: finishPass });

  /** Draw the photo into `output`, which has the size of its crop. */
  return (
    sensor: SensorImage,
    output: TgpuTexture<{
      size: readonly [number, number];
      format: typeof WorkingFormat;
    }> &
      RenderFlag &
      StorageFlag,
  ) => {
    const finest = d.textureStorage2d(WorkingFormat, "write-only");
    const image = output.createView(finest, { mipLevelCount: 1 });
    const sent = sendSensor(root, sensor);
    const { greens, camera, destroy } = createSteps(root, sensor);
    greenPipeline
      .with(sent.group)
      .with(root.createBindGroup(greenLayout, { green: greens }))
      .dispatchWorkgroups(...groupsOf(sensor));
    colorPipeline
      .with(sent.group)
      .with(root.createBindGroup(colorLayout, { green: greens }))
      .with(root.createBindGroup(cameraLayout, { camera }))
      .dispatchWorkgroups(...groupsOf(sensor.crop));
    finishPipeline
      .with(sent.group)
      .with(root.createBindGroup(finishLayout, { camera }))
      .with(root.createBindGroup(imageLayout, { image }))
      .dispatchWorkgroups(...groupsOf(sensor.crop));
    sent.destroy();
    destroy();
  };
}
