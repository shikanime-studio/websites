import type { TgpuRoot, TgpuTextureView } from "typegpu";
import type { Histogram } from "./histogram";
import type { Overlay } from "./overlay";
import type { PhotoSource } from "./photo-source";
import type { PassPlugin, RenderPlugin, WorkingTexture } from "./plugin";
import tgpu, { common, d, std } from "typegpu";
import { createDemosaicStage } from "./demosaic";
import { createDevelopStage } from "./develop";
import { createHistogramStage } from "./histogram";
import { fitSize, planSteps } from "./plan";
import { checkPlugins, paramValues, WorkingFormat } from "./plugin";

/**
 * The rendering pipeline. A format only decides how its pixels get into the
 * first texture; from there every photo takes the same path:
 *
 *     photo -> working size -> overlays, each through its plugins -> bitmap
 */
export interface RenderEngine {
  /** Pixels a sensor may have along its longest side. */
  readonly largestSide: number;
  /** Rejects a photo the GPU has no memory for. */
  load: (source: PhotoSource) => Promise<LoadedPhoto>;
  render: (
    photo: LoadedPhoto,
    overlays: readonly Overlay[],
    options: RenderOptions,
  ) => Promise<Frame>;
  destroy: () => void;
}

export interface LoadedPhoto {
  readonly width: number;
  readonly height: number;
  /** Full size, with smaller copies so that scaling down does not alias. */
  readonly view: PhotoView;
  readonly quarterTurns: number;
  destroy: () => void;
}

export interface RenderOptions {
  /** The most pixels the frame may have along its longest side. */
  readonly longEdge: number;
  readonly histogram?: boolean | undefined;
}

export interface Frame {
  readonly bitmap: ImageBitmap;
  readonly histogram: Histogram | null;
}

type PhotoView = TgpuTextureView<d.WgslTexture2d<d.F32>>;

const Turn = d.struct({ x: d.vec2f, y: d.vec2f });

const intakeLayout = tgpu.bindGroupLayout({
  turn: { uniform: Turn },
  photo: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

/** Scale the photo to the working size, and turn it upright. */
export const intake = tgpu.fragmentFn({
  in: { uv: d.vec2f },
  out: d.vec4f,
})(({ uv }) => {
  "use gpu";
  const from = uv.sub(0.5);
  const turn = intakeLayout.$.turn;
  const at = d.vec2f(std.dot(turn.x, from), std.dot(turn.y, from)).add(0.5);
  return std.textureSample(intakeLayout.$.photo, intakeLayout.$.linear, at);
});

const outputLayout = tgpu.bindGroupLayout({
  image: { texture: d.texture2d(d.f32) },
});

/** Clamp to what a screen can show. The canvas wants alpha multiplied in. */
export const present = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const pixel = d.vec2u(position.xy);
  const color = std.saturate(std.textureLoad(outputLayout.$.image, pixel, 0));
  return d.vec4f(color.xyz.mul(color.w), color.w);
});

/** Working textures of one size, handed out and taken back. */
function createTexturePool(root: TgpuRoot) {
  let free: WorkingTexture[] = [];
  let size: readonly [number, number] = [0, 0];
  const clear = () => {
    free.forEach((texture) => texture.destroy());
    free = [];
  };
  return {
    resize(width: number, height: number) {
      if (size[0] === width && size[1] === height) return;
      clear();
      size = [width, height];
    },
    take(): WorkingTexture {
      return (
        free.pop() ??
        root
          .createTexture({ size, format: WorkingFormat })
          .$usage("sampled", "storage", "render")
      );
    },
    release(texture: WorkingTexture) {
      free.push(texture);
    },
    clear,
  };
}

export function createRenderEngine(
  device: GPUDevice,
  plugins: readonly RenderPlugin[],
): RenderEngine {
  checkPlugins(plugins);
  const root = tgpu.initFromDevice({ device });
  const vertex = common.fullScreenTriangle;
  const format = navigator.gpu.getPreferredCanvasFormat();
  const intakePipeline = root.createRenderPipeline({
    vertex,
    fragment: intake,
    targets: { format: WorkingFormat },
  });
  const presentPipeline = root.createRenderPipeline({
    vertex,
    fragment: present,
    targets: { format },
  });
  const sampler = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  const turn = root.createBuffer(Turn).$usage("uniform");
  const develop = createDevelopStage(root, plugins);
  const countHistogram = createHistogramStage(root);
  let demosaic: ReturnType<typeof createDemosaicStage> | undefined;
  const pool = createTexturePool(root);
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext("webgpu");
  if (!context) throw new Error("This browser cannot draw with WebGPU here");
  context.configure({ device, format, alphaMode: "premultiplied" });

  const effects = new Map<PassPlugin, ReturnType<PassPlugin["create"]>>();
  const effectOf = (plugin: PassPlugin) => {
    const known = effects.get(plugin);
    if (known) return known;
    const created = plugin.create(root);
    effects.set(plugin, created);
    return created;
  };

  const mipLevels = (size: readonly [number, number]) =>
    Math.floor(Math.log2(Math.max(...size))) + 1;

  const largestSide = device.limits.maxTextureDimension2D;

  function upload(source: PhotoSource): LoadedPhoto {
    if (source.kind === "bitmap") {
      const { bitmap } = source;
      const { width, height } = bitmap;
      // Larger than the device can hold: it is scaled on the way in.
      const fitted = fitSize(width, height, largestSide);
      const size = [fitted.width, fitted.height] as const;
      const texture = root
        .createTexture({
          size,
          format: "rgba8unorm",
          mipLevelCount: mipLevels(size),
        })
        .$usage("sampled", "render");
      texture.write(bitmap, { fit: "stretch" });
      bitmap.close();
      texture.generateMipmaps();
      return {
        ...{ width, height, quarterTurns: 0 },
        view: texture.createView(d.texture2d(d.f32)),
        destroy: () => texture.destroy(),
      };
    }
    const { sensor, quarterTurns } = source;
    const { width, height } = sensor.crop;
    const size = [width, height] as const;
    const texture = root
      .createTexture({
        size,
        format: WorkingFormat,
        mipLevelCount: mipLevels(size),
      })
      .$usage("sampled", "render", "storage");
    demosaic ??= createDemosaicStage(root);
    demosaic(
      sensor,
      texture.createView(d.textureStorage2d(WorkingFormat, "write-only"), {
        mipLevelCount: 1,
      }),
    );
    texture.generateMipmaps();
    const isSideways = quarterTurns % 2 === 1;
    return {
      width: isSideways ? height : width,
      height: isSideways ? width : height,
      quarterTurns,
      view: texture.createView(d.texture2d(d.f32)),
      destroy: () => texture.destroy(),
    };
  }

  /** Every step draws into a new texture and gives the old one back. */
  function draw(
    photo: LoadedPhoto,
    overlays: readonly Overlay[],
    width: number,
    height: number,
  ): WorkingTexture {
    let current = pool.take();
    const angle = (photo.quarterTurns * Math.PI) / 2;
    turn.write({
      x: d.vec2f(Math.cos(angle), Math.sin(angle)),
      y: d.vec2f(-Math.sin(angle), Math.cos(angle)),
    });
    intakePipeline
      .with(
        root.createBindGroup(intakeLayout, {
          turn,
          photo: photo.view,
          linear: sampler,
        }),
      )
      .withColorAttachment({ view: current })
      .draw(3);

    const into = (
      input: WorkingTexture,
      run: (output: WorkingTexture) => void,
    ): WorkingTexture => {
      const output = pool.take();
      run(output);
      pool.release(input);
      return output;
    };

    develop.setOverlays(overlays);
    for (const step of planSteps(overlays, plugins)) {
      if (step.kind === "color") {
        current = into(current, (output) =>
          develop.draw(current, output, step.from, step.to, true),
        );
        continue;
      }
      const { index } = step;
      let drawn = pool.take();
      develop.draw(current, drawn, index, index + 1, false);
      for (const plugin of step.plugins) {
        const params = paramValues(plugin, overlays[index]!.modules);
        const input = drawn;
        drawn = into(input, (output) =>
          effectOf(plugin)({ input, output, width, height, params }),
        );
      }
      current = into(current, (output) =>
        develop.composite(current, drawn, output, index),
      );
      pool.release(drawn);
    }
    return current;
  }

  return {
    largestSide,
    async load(source) {
      // Without this, a texture that did not fit in memory would draw black.
      device.pushErrorScope("out-of-memory");
      const photo = upload(source);
      const error = await device.popErrorScope();
      if (!error) return photo;
      photo.destroy();
      throw new Error("The GPU has no memory left for this photo");
    },
    async render(photo, overlays, { longEdge, histogram }) {
      const { width, height } = fitSize(photo.width, photo.height, longEdge);
      pool.resize(width, height);
      const image = draw(photo, overlays, width, height);
      const counting = histogram ? countHistogram(image, width, height) : null;

      canvas.width = width;
      canvas.height = height;
      presentPipeline
        .with(
          root.createBindGroup(outputLayout, {
            image: image.createView(d.texture2d(d.f32)),
          }),
        )
        .withColorAttachment({ view: context })
        .draw(3);
      const bitmap = canvas.transferToImageBitmap();
      pool.release(image);
      return { bitmap, histogram: await counting };
    },
    destroy() {
      pool.clear();
      root.destroy();
      device.destroy();
    },
  };
}

/** The best device this browser offers, or `null` without WebGPU. */
export async function requestRenderDevice(): Promise<GPUDevice | null> {
  if (typeof navigator === "undefined" || !("gpu" in navigator)) return null;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return null;
  // The defaults are lower than what medium format photos need.
  const { maxTextureDimension2D, maxBufferSize, maxStorageBufferBindingSize } =
    adapter.limits;
  return adapter.requestDevice({
    requiredLimits: {
      maxTextureDimension2D,
      maxBufferSize,
      maxStorageBufferBindingSize,
    },
  });
}
