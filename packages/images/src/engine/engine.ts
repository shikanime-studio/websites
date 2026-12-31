import type { Scope } from "effect";
import type { TgpuRoot, TgpuTextureView } from "typegpu";
import type { LensProfile } from "../codec/sensor/lens-profile";
import type { Drawing } from "../output/drawing";
import type { DrawWatermark } from "../output/watermark-drawing";
import type { AddedEffect } from "./added/added-effect";
import type { Chosen } from "./chosen-plugins";
import type { Painter } from "./graph/drawing";
import type { Graph } from "./graph/graph";
import type { DrawnLayer } from "./graph/layers";
import type { MemoryLimits } from "./graph/memory";
import type { Overlay } from "./graph/overlay";
import type { FoundPeople } from "./graph/people";
import type { Area, View } from "./part";
import type { LaidWatermark, Look, Reader } from "./passes/deliver";
import type { Framing, Size } from "./passes/framing";
import type { PhotoSource, Shortfall } from "./photo-source";
import type {
  PassPlugin,
  Picture,
  RenderPlugin,
  WorkingTexture,
} from "./plugin";
import type { Histogram } from "./scopes/histogram";
import type { ScopeKind, Scopes } from "./scopes/scopes";
import { Effect, Stream } from "effect";
import tgpu, { common, d, std } from "typegpu";
import {
  DrawFailed,
  EffectRefused,
  messageOf,
  NoGpu,
  OutOfGpuMemory,
} from "../errors";
import { addedIn, toRenderPlugin, trialsOf } from "./added/added-effect";
import { choosePlugins } from "./chosen-plugins";
import { createDrawing } from "./graph/drawing";
import { inputOf, overlaysOf } from "./graph/graph";
import { layersOf } from "./graph/layers";
import { createIdentities, createMemory, noMemory } from "./graph/memory";
import { PhotoParts } from "./graph/people";
import { fitSize, planSteps } from "./graph/plan";
import {
  clampArea,
  growArea,
  inSteps,
  partOf,
  reachOf,
  scaleSize,
} from "./part";
import { blendAt, createBlendStage } from "./passes/blend";
import { createDeliverStage, uploadWatermark } from "./passes/deliver";
import { createDemosaicStage } from "./passes/demosaic";
import { createDevelopStage } from "./passes/develop";
import {
  framingOf,
  FramingSchema,
  placeIn,
  toShaderFraming,
} from "./passes/framing";
import { createLensReader, LensSchema, toShaderLens } from "./passes/lens";
import { createPatchStage, patchesOf } from "./passes/patch";
import { createReshapeStage, takenPointOf } from "./passes/reshape";
import { createRetouchStage, storedPlaceOf } from "./passes/retouch";
import { checkPlugins, compareStages, isActive, WorkingFormat } from "./plugin";
import { createHistogramStage } from "./scopes/histogram";
import { createScopesStage } from "./scopes/scopes";

/**
 * The rendering pipeline. A format only decides how its pixels get into the
 * first texture; from there every photo takes the same path:
 *
 *     photo -> its frame, at working size -> overlays, each through its plugins
 *           -> bitmap
 */
export interface RenderEngine {
  /** Pixels a sensor may have along its longest side. */
  readonly largestSide: number;
  /** Put a photo on the GPU, until the scope closes. */
  load: (
    source: PhotoSource,
  ) => Effect.Effect<LoadedPhoto, DrawFailed | OutOfGpuMemory, Scope.Scope>;
  render: (
    photo: LoadedPhoto,
    graph: Graph,
    options: RenderOptions,
  ) => Effect.Effect<Frame, DrawFailed | OutOfGpuMemory>;
  /**
   * Draw a photo at the size it is exported in, to read as many bits of it as a
   * file can hold. It stays on the GPU until the scope closes.
   */
  deliver: (
    photo: LoadedPhoto,
    graph: Graph,
    options: DeliverOptions,
  ) => Effect.Effect<Delivered, DrawFailed | OutOfGpuMemory, Scope.Scope>;
  /** The pictures that make up a photo when they lie on each other. */
  layers: (
    photo: LoadedPhoto,
    graph: Graph,
    options: DrawnWith,
  ) => readonly DrawnLayer[];
  /** Draw one of those, as large as `deliver` draws the whole. */
  deliverLayer: (
    photo: LoadedPhoto,
    graph: Graph,
    layer: DrawnLayer,
    options: DeliverOptions,
  ) => Effect.Effect<LayerDrawing, DrawFailed | OutOfGpuMemory, Scope.Scope>;
  /**
   * Draw a small picture with an effect, at both ends of its sliders. It takes
   * for ever when the effect does: the caller decides how long to wait.
   */
  tryEffect: (
    effect: AddedEffect,
  ) => Effect.Effect<void, DrawFailed | EffectRefused>;
}

export interface LoadedPhoto {
  readonly width: number;
  readonly height: number;
  /** Full size, with smaller copies so that scaling down does not alias. */
  readonly view: PhotoView;
  readonly quarterTurns: number;
  /** What the lens did to it, if the camera says. */
  readonly lens?: LensProfile | undefined;
  /** Why it is shown with less than its file holds, if it is. */
  readonly shortfall?: Shortfall | undefined;
  /** Who is in it, once that is found. Masks of people wait for it. */
  readonly people?: FoundPeople | undefined;
  /** The pictures that overlays name. One that is not here is left out. */
  readonly pictures?: ReadonlyMap<string, Picture> | undefined;
}

/** A photo as the engine keeps it. Only the scope it was loaded in frees it. */
interface HeldPhoto extends LoadedPhoto {
  readonly destroy: () => void;
}

/** An overlay that does nothing, to draw where people are. */
const everyone: Overlay = {
  modules: {},
  mask: {
    kind: "people",
    person: null,
    parts: PhotoParts.filter((part) => part !== "backdrop"),
    inverted: false,
  },
  opacity: 1,
};

/** What a photo is drawn with. */
export interface DrawnWith {
  /** Ids of the plugins to draw with. Without it, all that there are. */
  readonly plugins?: readonly string[] | undefined;
  /** Effects to draw with besides those that the engine was made with. */
  readonly added?: readonly AddedEffect[] | undefined;
}

/** A photo for a file. */
export interface Delivered extends Drawing {
  /** What lies over it, by itself on nothing, for a file with layers. */
  readonly watermark: Drawing | null;
}

/** One layer: what it shows, and where. */
export interface LayerDrawing {
  readonly picture: Drawing;
  /** Its opacity is how much shows. Without one, all of the picture does. */
  readonly mask: Drawing | null;
}

/** How a photo is drawn for a file. */
export interface DeliverOptions extends DrawnWith {
  /** The most pixels that it may have along its longest side. */
  readonly longEdge: number;
  /** What to lay over it, but not over its layers. */
  readonly watermark?: DrawWatermark | undefined;
}

export interface RenderOptions extends DrawnWith {
  /** The most pixels the whole frame may have along its longest side. */
  readonly longEdge: number;
  /** Draw only this, at its own scale, instead of the whole frame. */
  readonly view?: View | undefined;
  readonly histogram?: boolean | undefined;
  readonly scopes?: readonly ScopeKind[] | undefined;
  /** Show what an overlay covers, by its place in `overlaysOf`. */
  readonly maskOf?: number | undefined;
  /** Nothing is drawn at this size again: do not keep textures for it. */
  readonly once?: boolean | undefined;
}

export interface Frame {
  readonly bitmap: ImageBitmap;
  /** What the bitmap shows, in a drawing of `whole` pixels. */
  readonly area: Area;
  readonly whole: Size;
  readonly histogram: Histogram | null;
  /** Without any that were asked for, nothing. */
  readonly scopes: Scopes | null;
}

/** Where a drawing is in the frame, and how large all of it would be. */
interface Placement {
  readonly frame: Framing;
  readonly whole: Size;
  readonly area: Area;
  readonly scale: number;
  readonly drawnPhoto: Size;
}

type PhotoView = TgpuTextureView<d.WgslTexture2d<d.F32>>;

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

const outputLayout = tgpu.bindGroupLayout({
  /** The first pixel of the image that is shown. */
  start: { uniform: d.vec2u },
  image: { texture: d.texture2d(d.f32) },
});

/** Clamp to what a screen can show. The canvas wants alpha multiplied in. */
export const present = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const pixel = d.vec2u(position.xy).add(outputLayout.$.start);
  const color = std.saturate(std.textureLoad(outputLayout.$.image, pixel, 0));
  return d.vec4f(color.xyz.mul(color.w), color.w);
});

/** One that is being written is another effect after every change. */
const AddedKept = 32;

/** The sides of the picture that an effect is tried on. */
const TrialSize = 64;

/** The whole photo and the part in view are drawn in turns. */
const SizesKept = 2;

/** Small pictures of its steps are drawn in between, and take little memory. */
const SmallSide = 256;
const SmallSizesKept = 4;
const isSmall = ([width, height]: readonly [number, number]) =>
  Math.max(width, height) <= SmallSide;

const PixelBytes = 8;

/**
 * Pictures of steps between two drawings. At the size of a phone they take some
 * 15 MB each, and at that of a large screen up to 80. Of a photo that is zoomed
 * in, the whole and the part in view each have a few.
 */
const PicturesKept: MemoryLimits = {
  bytes: 256 * 1024 * 1024,
  large: 6,
  small: 32,
  smallBytes: SmallSide * SmallSide * PixelBytes,
};

/** Working textures, handed out and taken back, for the last sizes drawn. */
function createTexturePool(root: TgpuRoot) {
  interface Shelf {
    readonly size: readonly [number, number];
    readonly free: WorkingTexture[];
  }
  let shelves: Shelf[] = [];
  let size: readonly [number, number] = [0, 0];
  let free: WorkingTexture[] = [];
  const drop = (shelf: Shelf) =>
    shelf.free.splice(0).forEach((texture) => texture.destroy());
  const clear = () => shelves.forEach(drop);
  return {
    resize(width: number, height: number) {
      const known = shelves.find(
        (shelf) => shelf.size[0] === width && shelf.size[1] === height,
      );
      const shelf = known ?? { size: [width, height], free: [] };
      const all = [shelf, ...shelves.filter((other) => other !== shelf)];
      const small = all.filter((one) => isSmall(one.size));
      const large = all.filter((one) => !isSmall(one.size));
      small.splice(SmallSizesKept).forEach(drop);
      large.splice(SizesKept).forEach(drop);
      shelves = [...small, ...large];
      ({ size, free } = shelf);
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

/** What draws on a canvas with the GPU. */
function drawOn(canvas: OffscreenCanvas): GPUCanvasContext {
  const context = canvas.getContext("webgpu");
  if (!context) throw new Error("This browser cannot draw with WebGPU here");
  return context;
}

function buildEngine(device: GPUDevice, installed: readonly RenderPlugin[]) {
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
  const framingBuffer = root.createBuffer(FramingSchema).$usage("uniform");
  const lensBuffer = root.createBuffer(LensSchema).$usage("uniform");
  const start = root.createBuffer(d.vec2u).$usage("uniform");
  const reshape = createReshapeStage(root);
  const develop = createDevelopStage(root, installed, reshape);
  let blend: ReturnType<typeof createBlendStage> | undefined;
  const countHistogram = createHistogramStage(root);
  let countScopes: ReturnType<typeof createScopesStage> | undefined;
  let demosaic: ReturnType<typeof createDemosaicStage> | undefined;
  let readDrawing: ReturnType<typeof createDeliverStage> | undefined;
  const retouch = createRetouchStage(root, reshape);
  let patch: ReturnType<typeof createPatchStage> | undefined;
  const pool = createTexturePool(root);
  const memory = createMemory<WorkingTexture>({
    limits: PicturesKept,
    bytesOf: ({ props: { size } }) => size[0] * size[1] * PixelBytes,
    drop: (texture) => texture.destroy(),
  });
  const identityOf = createIdentities();
  const canvas = new OffscreenCanvas(1, 1);
  const context = drawOn(canvas);

  let isLost = false;
  void device.lost.then(() => {
    isLost = true;
  });
  /** Waits for all that was asked of the GPU. An effect can be the end of it. */
  const finished = async () => {
    await device.queue.onSubmittedWorkDone();
    // A GPU that is lost has nothing left to do either.
    await new Promise((resolve) => setTimeout(resolve));
    if (isLost) throw new Error("The GPU was lost");
  };

  const effects = new WeakMap<PassPlugin, ReturnType<PassPlugin["create"]>>();
  const effectOf = (plugin: PassPlugin) => {
    const known = effects.get(plugin);
    if (known) return known;
    const created = plugin.create(root);
    effects.set(plugin, created);
    return created;
  };

  /** An effect arrives anew with every drawing, and is only made once. */
  const addedPlugins = new Map<string, PassPlugin>();
  const pluginOf = (effect: AddedEffect): PassPlugin => {
    const key = JSON.stringify(effect);
    const plugin = addedPlugins.get(key) ?? toRenderPlugin(effect);
    // The last one used goes last, and the first one goes.
    addedPlugins.delete(key);
    addedPlugins.set(key, plugin);
    for (const old of addedPlugins.keys()) {
      if (addedPlugins.size <= AddedKept) break;
      addedPlugins.delete(old);
    }
    return plugin;
  };
  const isInstalled = ({ declaration }: AddedEffect) =>
    installed.some(({ id }) => id === declaration.id);

  const mipLevels = (size: readonly [number, number]) =>
    Math.floor(Math.log2(Math.max(...size))) + 1;

  const largestSide = device.limits.maxTextureDimension2D;

  /** With the photo goes all that was drawn of it. */
  const heldBy = (texture: { destroy: () => void }, view: PhotoView) => ({
    view,
    destroy: () => {
      memory.forget(view);
      texture.destroy();
    },
  });

  function upload(source: PhotoSource): HeldPhoto {
    const { shortfall } = source;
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
        ...{ width, height, quarterTurns: 0, shortfall },
        ...heldBy(texture, texture.createView(d.texture2d(d.f32))),
      };
    }
    const { sensor, quarterTurns } = source;
    const { lens } = sensor;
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
      ...{ quarterTurns, lens, shortfall },
      ...heldBy(texture, texture.createView(d.texture2d(d.f32))),
    };
  }

  /** Readies the GPU for a drawing, and answers with what draws its steps. */
  function begin(
    photo: LoadedPhoto,
    { graph, plugins }: Chosen,
    { frame, whole, area, scale, drawnPhoto }: Placement,
    isKept: boolean,
  ) {
    const { width, height } = area;
    const framing = partOf(frame, area, whole);
    const overlays = overlaysOf(graph);
    const spots = overlays.flatMap(({ spots = [] }) => spots);
    const pictureOf = ({ picture: named = "" }: Overlay) =>
      photo.pictures?.get(named) ?? null;
    reshape.update(frame.bent, photo);
    develop.setFraming(framing, photo, width, {
      left: area.left / whole.width,
      top: area.top / whole.height,
      width: width / whole.width,
      height: height / whole.height,
    });
    // Who looks at people gets a mask of them that no overlay has.
    const isAmongPeople = plugins.some(
      (plugin) =>
        plugin.kind === "pass" &&
        plugin.looksAtPeople &&
        overlays.some(({ modules }) => isActive(plugin, modules)),
    );
    develop.setOverlays(
      isAmongPeople ? [...overlays, everyone] : overlays,
      photo,
    );

    const patches = patchesOf(overlays, plugins).flatMap(({ index, area }) => {
      const picture = pictureOf(overlays[index]!);
      return picture ? [{ index, area, picture }] : [];
    });

    /** The photo in its frame, with its spots healed. */
    const intoFrame = (output: WorkingTexture) => {
      /** Where a step in the upright photo goes in the one stored. */
      const along = (step: readonly [number, number]) => {
        const [x, y] = storedPlaceOf(photo.quarterTurns, step);
        return [x - 0.5, y - 0.5] as const;
      };
      const [across, down] = [along([1.5, 0.5]), along([0.5, 1.5])];
      turn.write({
        x: d.vec2f(across[0], down[0]),
        y: d.vec2f(across[1], down[1]),
      });
      framingBuffer.write(toShaderFraming(framing, photo, width));
      const isSideways = photo.quarterTurns % 2 === 1;
      const stored = isSideways
        ? { width: photo.height, height: photo.width }
        : photo;
      lensBuffer.write(toShaderLens(framing.lens, stored));
      intakePipeline
        .with(
          root.createBindGroup(intakeLayout, {
            framing: framingBuffer,
            turn,
            lens: lensBuffer,
            photo: photo.view,
            linear: sampler,
          }),
        )
        .with(reshape.group())
        .withColorAttachment({ view: output })
        .draw(3);
      retouch(
        output,
        { ...photo, spots, photo, lens: framing.lens },
        framing,
        lensBuffer,
      );
    };

    /** The same with parts of it covered, each through its own mask. */
    const intoPatched = (output: WorkingTexture) => {
      patch ??= createPatchStage(root, reshape);
      let below = pool.take();
      intoFrame(below);
      for (const [at, { index, area, picture }] of patches.entries()) {
        const covered = pool.take();
        const next = at === patches.length - 1 ? output : pool.take();
        const drawn = { framing, photo, drawnWidth: width };
        patch(drawn, area, picture, { below, output: covered });
        develop.composite(below, covered, next, index);
        [below, covered].forEach(pool.release);
        below = next;
      }
    };

    const painter: Painter<WorkingTexture> = {
      take: pool.take,
      release: pool.release,
      frame: patches.length > 0 ? intoPatched : intoFrame,
      color: develop.draw,
      cover: develop.cover,
      composite: develop.composite,
      people: (below, output) => develop.cover(below, output, overlays.length),
      pass: ({ plugin, index, mask, people, ...drawn }) =>
        effectOf(plugin)({
          ...drawn,
          ...{ width, height, photo: drawnPhoto, frame: whole, scale },
          mask: () => {
            if (plugin.looksAtMask) return mask();
            throw new Error(`${plugin.id} does not say that it looks at masks`);
          },
          people: () => {
            if (plugin.looksAtPeople) return people();
            throw new Error(
              `${plugin.id} does not say that it looks at people`,
            );
          },
          picture: pictureOf(overlays[index]!),
          origin: { x: area.left, y: area.top },
        }),
      blend: ({ branches, blend: mode, opacity }, place, pictures, output) => {
        blend ??= createBlendStage(root);
        blend(blendAt(mode, opacity, place, branches.length), pictures, output);
      },
    };
    if (isKept) memory.begin(photo.view);
    return createDrawing({
      ...{ painter, overlays, plugins, identityOf },
      memory: isKept ? memory : noMemory<WorkingTexture>(),
      photo: JSON.stringify([
        identityOf(photo.view),
        photo.people ? identityOf(photo.people) : null,
        ...[frame, whole, area, scale, spots],
        ...patches.map(({ index, area, picture }) => {
          const { mask, range, opacity } = overlays[index]!;
          return [area, identityOf(picture.view), mask, range, opacity];
        }),
      ]),
      pictureOf: (overlay) => {
        const picture = pictureOf(overlay);
        return picture && identityOf(picture.view);
      },
    });
  }

  /** The last overlay of a graph at full strength, and what its mask covers. */
  function drawApart(
    photo: LoadedPhoto,
    chosen: Chosen,
    placement: Placement,
  ): { readonly picture: WorkingTexture; readonly mask: WorkingTexture } {
    const { graph, plugins } = chosen;
    const drawing = begin(photo, chosen, placement, false);
    const before = graph.slice(0, -1);
    const index = overlaysOf(before).length;
    const below = drawing.draw(planSteps(before, plugins));
    const [step] = planSteps(graph.slice(-1), plugins, index);
    let picture: WorkingTexture;
    if (step?.kind === "passes") picture = drawing.drawAside(below, step);
    else {
      picture = pool.take();
      develop.draw(below, picture, index, index + 1, false);
    }
    const mask = pool.take();
    develop.cover(below, mask, index);
    drawing.free(below);
    return { picture, mask };
  }

  /** What to draw a graph with. */
  function choose(asked: Graph, options: DrawnWith): Chosen {
    const added = (options.added ?? [])
      .filter((effect) => !isInstalled(effect))
      .map(pluginOf);
    const all = [...installed, ...added].sort(compareStages);
    return choosePlugins(asked, all, options.plugins);
  }

  /**
   * All of a graph. What stays the same is kept for the next drawing of it, and
   * may be what this answers with: give it back with `free`.
   */
  function draw(
    photo: LoadedPhoto,
    chosen: Chosen,
    placement: Placement,
    isKept = false,
  ) {
    const { draw, free } = begin(photo, chosen, placement, isKept);
    const picture = draw(planSteps(chosen.graph, chosen.plugins));
    return { picture, free: () => free(picture) };
  }

  /** The same, and where in the photo that is. */
  function plan(
    photo: LoadedPhoto,
    asked: Graph,
    options: DeliverOptions & Pick<RenderOptions, "view">,
  ) {
    const { view, longEdge } = options;
    const chosen = choose(asked, options);
    const { graph, plugins } = chosen;
    const frame = framingOf(graph, plugins, photo);
    const whole = view
      ? scaleSize(frame.size, view.scale)
      : fitSize(
          frame.size.width,
          frame.size.height,
          Math.min(longEdge, largestSide),
        );
    const area = clampArea(view ?? { left: 0, top: 0, ...whole }, whole);
    const scale = whole.width / frame.size.width;
    const drawnPhoto = {
      width: photo.width * scale,
      height: photo.height * scale,
    };
    // What is around the view changes what is in it.
    const reach = reachOf(graph, plugins, { photo: drawnPhoto, scale });
    const drawn = growArea(area, inSteps(reach), whole);
    const placement: Placement = {
      ...{ frame, whole, scale, drawnPhoto },
      area: drawn,
    };
    return { chosen, area, placement };
  }

  /** Only then is it known that an effect of others does end. */
  const othersDone = async (graph: Graph, { added = [] }: DrawnWith) => {
    if (addedIn(graph, added).length > 0) await finished();
  };

  async function render(
    photo: LoadedPhoto,
    asked: Graph,
    options: RenderOptions,
  ): Promise<Frame> {
    const { histogram, scopes = [], maskOf } = options;
    const { chosen, area, placement } = plan(photo, asked, options);
    const { graph, plugins } = chosen;
    const { whole, area: drawn } = placement;
    const { width, height } = area;
    pool.resize(drawn.width, drawn.height);
    const overlayShown =
      maskOf === undefined ? undefined : overlaysOf(graph)[maskOf];
    // Before the rest: the masks go by the overlays that were drawn last.
    const given = overlayShown?.range
      ? draw(photo, { graph: inputOf(graph, maskOf!), plugins }, placement)
      : null;
    const isKept = !options.once;
    const drawing = draw(photo, chosen, placement, isKept);
    let image = drawing.picture;
    const counting = histogram
      ? countHistogram(image, drawn.width, drawn.height)
      : null;
    if (scopes.length > 0) countScopes ??= createScopesStage(root);
    const looking =
      scopes.length > 0
        ? countScopes!(image, drawn.width, drawn.height, scopes)
        : null;
    if (overlayShown) {
      const revealed = pool.take();
      develop.reveal(image, given?.picture ?? image, revealed, maskOf!);
      image = revealed;
    }
    start.write(d.vec2u(area.left - drawn.left, area.top - drawn.top));

    canvas.width = width;
    canvas.height = height;
    // For every frame: Firefox forgets it once the bitmap is taken out.
    context.configure({ device, format, alphaMode: "premultiplied" });
    presentPipeline
      .with(
        root.createBindGroup(outputLayout, {
          start,
          image: image.createView(d.texture2d(d.f32)),
        }),
      )
      .withColorAttachment({ view: context })
      .draw(3);
    const bitmap = canvas.transferToImageBitmap();
    if (image !== drawing.picture) pool.release(image);
    given?.free();
    drawing.free();
    if (isKept) memory.settle();
    else pool.clear();
    const [counted, seen] = await Promise.all([counting, looking]);
    await othersDone(graph, options);
    return { bitmap, area, whole, histogram: counted, scopes: seen };
  }

  /** One pixel that one sees through, for what is to be by itself. */
  const createNothing = (): WorkingTexture =>
    root
      .createTexture({ size: [1, 1], format: WorkingFormat })
      .$usage("sampled", "storage", "render");

  /** Pictures that are kept, until they are destroyed. */
  async function drawKept(
    photo: LoadedPhoto,
    asked: Graph,
    { watermark, ...options }: DeliverOptions,
    layer?: DrawnLayer,
  ) {
    const { chosen, placement } = plan(photo, asked, options);
    // A file takes far more memory than the screen.
    memory.forget();
    pool.resize(placement.whole.width, placement.whole.height);
    const drawn = layer
      ? drawLayer(photo, chosen, placement, layer)
      : { picture: draw(photo, chosen, placement).picture, mask: null };
    // Nothing is drawn at this size again, and it is a large one.
    pool.clear();
    await othersDone(chosen.graph, options);
    const readerOf =
      (image: WorkingTexture, over?: LaidWatermark) =>
      (look: Look, size: Size) => {
        readDrawing ??= createDeliverStage(root);
        return readDrawing(image, look, size, over);
      };
    const { whole } = placement;
    const laid =
      watermark && !layer
        ? uploadWatermark(device, watermark(whole), whole)
        : undefined;
    const nothing = laid && createNothing();
    return {
      size: whole,
      read: readerOf(drawn.picture, laid),
      readMask: drawn.mask && readerOf(drawn.mask),
      readWatermark: nothing ? readerOf(nothing, laid) : null,
      destroy: () => {
        drawn.picture.destroy();
        drawn.mask?.destroy();
        nothing?.destroy();
        laid?.texture.destroy();
      },
    };
  }

  /** The steps up to a layer, in the frame of all. */
  function drawLayer(
    photo: LoadedPhoto,
    { graph, plugins }: Chosen,
    placement: Placement,
    { upTo, kind }: DrawnLayer,
  ) {
    const chosen = { graph: graph.slice(0, upTo), plugins };
    // Bent by these steps alone, but as large and in the same place.
    const { size, x, y, center, lens } = placement.frame;
    const own = framingOf(chosen.graph, plugins, photo);
    const frame = { ...own, ...{ size, x, y, center, lens } };
    return kind === "part"
      ? drawApart(photo, chosen, { ...placement, frame })
      : {
          picture: draw(photo, chosen, { ...placement, frame }).picture,
          mask: null,
        };
  }

  /** Which layers there are, by what each step does to this photo. */
  function layers(photo: LoadedPhoto, asked: Graph, options: DrawnWith) {
    const { graph, plugins } = choose(asked, options);
    return layersOf(
      graph,
      plugins,
      (steps) =>
        (framingOf(steps, plugins, photo).bent?.moves.length ?? 0) +
        patchesOf(overlaysOf(steps), plugins).length,
    );
  }

  function tryEffect(effect: AddedEffect): void {
    const run = toRenderPlugin(effect).create(root);
    const size = { width: TrialSize, height: TrialSize };
    const textures = [0, 1].map(() =>
      root
        .createTexture({ size: [TrialSize, TrialSize], format: WorkingFormat })
        .$usage("sampled", "storage", "render"),
    );
    const [input, output] = textures;
    for (const params of trialsOf(effect)) {
      run({
        ...{ input: input!, output: output!, params, scale: 1 },
        ...{ mask: () => input!, people: () => input!, picture: null },
        ...{ ...size, photo: size, frame: size, origin: { x: 0, y: 0 } },
      });
    }
    textures.forEach((texture) => texture.destroy());
  }

  /** Gives back what is only kept to be faster, if there is any. */
  const makeRoom = () => {
    pool.clear();
    return memory.forget();
  };

  return {
    largestSide,
    makeRoom,
    upload,
    render,
    drawKept,
    layers,
    tryEffect,
    finished,
    destroy() {
      makeRoom();
      root.destroy();
    },
  };
}

const drawFailed = (cause: unknown) =>
  new DrawFailed({ message: messageOf(cause) });

/** Runs until the scope closes; everything it holds on the GPU goes with it. */
export const makeRenderEngine = Effect.fnUntraced(function* (
  device: GPUDevice,
  plugins: readonly RenderPlugin[],
): Effect.fn.Return<RenderEngine, DrawFailed, Scope.Scope> {
  checkPlugins(plugins);
  const engine = yield* Effect.acquireRelease(
    Effect.try({
      try: () => buildEngine(device, plugins),
      catch: drawFailed,
    }),
    ({ destroy }) => Effect.sync(destroy),
  );
  const { largestSide, upload, render, drawKept, layers } = engine;
  const { tryEffect, finished, makeRoom } = engine;

  /**
   * Without this, a texture that did not fit in memory would draw black. `run`
   * must do all its GPU work before it first waits, so that two photos never
   * read each other's errors.
   */
  const attempt = <A>(
    run: () => A | Promise<A>,
    discard: (result: A) => void,
  ): Effect.Effect<A, DrawFailed | OutOfGpuMemory> =>
    Effect.tryPromise({
      try: async () => {
        device.pushErrorScope("out-of-memory");
        // As a promise, also when it throws, so that the scope always ends.
        const running = (async () => run())();
        const failing = device.popErrorScope();
        const [result, error] = await Promise.all([running, failing]);
        return { result, error };
      },
      catch: drawFailed,
    }).pipe(
      Effect.flatMap(({ result, error }) => {
        if (!error) return Effect.succeed(result);
        discard(result);
        return Effect.fail(new OutOfGpuMemory());
      }),
    );

  /**
   * The same, and once more without the pictures that were kept to be faster.
   * They may be what the memory went to, and one that did not fit is empty.
   */
  const checked = <A>(
    run: () => A | Promise<A>,
    discard: (result: A) => void,
  ): Effect.Effect<A, DrawFailed | OutOfGpuMemory> =>
    attempt(run, discard).pipe(
      Effect.catchTag("OutOfGpuMemory", (error) =>
        Effect.suspend(() =>
          makeRoom() ? attempt(run, discard) : Effect.fail(error),
        ),
      ),
    );

  /** The same for what is held on the GPU, until the scope closes. */
  const held = <A extends { readonly destroy: () => void }>(
    run: () => A | Promise<A>,
  ) =>
    Effect.acquireRelease(
      checked(run, ({ destroy }) => destroy()),
      ({ destroy }) => Effect.sync(destroy),
    );

  /** What is read of a picture on the GPU, as its rows are taken. */
  const drawingOf = (
    own: Size,
    read: (look: Look, size: Size) => Reader,
  ): Drawing => ({
    ...own,
    read: (look, size = own) =>
      Stream.unwrap(
        Effect.map(
          held(() => read(look, size)),
          ({ next }) =>
            Stream.unfold(null, () =>
              Effect.tryPromise({ try: next, catch: drawFailed }).pipe(
                Effect.map((pixels) =>
                  pixels ? ([pixels, null] as const) : undefined,
                ),
              ),
            ),
        ),
      ),
  });

  return {
    largestSide,
    layers,
    load: (source) => held(() => upload(source)),
    deliver: (photo, graph, options) =>
      Effect.map(
        held(() => drawKept(photo, graph, options)),
        ({ size, read, readWatermark }) => ({
          ...drawingOf(size, read),
          watermark: readWatermark && drawingOf(size, readWatermark),
        }),
      ),
    deliverLayer: (photo, graph, layer, options) =>
      Effect.map(
        held(() => drawKept(photo, graph, options, layer)),
        ({ size, read, readMask }) => ({
          picture: drawingOf(size, read),
          mask: readMask && drawingOf(size, readMask),
        }),
      ),
    render: (photo, graph, options) =>
      checked(
        () => render(photo, graph, options),
        ({ bitmap }) => bitmap.close(),
      ),
    tryEffect: (effect) =>
      Effect.tryPromise({
        try: async () => {
          device.pushErrorScope("validation");
          // As a promise, also when it throws, so that the scope always ends.
          const trying = (async () => tryEffect(effect))();
          const failing = device.popErrorScope();
          const [error] = await Promise.all([failing, trying]);
          if (!error) await finished();
          return error;
        },
        catch: drawFailed,
      }).pipe(
        Effect.flatMap((error) =>
          error
            ? Effect.fail(new EffectRefused({ message: error.message }))
            : Effect.void,
        ),
      ),
  };
});

/** The best GPU this browser offers, until the scope closes. */
export const requestRenderDevice: Effect.Effect<GPUDevice, NoGpu, Scope.Scope> =
  Effect.acquireRelease(
    Effect.gen(function* () {
      if (typeof navigator === "undefined" || !navigator.gpu) {
        return yield* new NoGpu();
      }
      const adapter = yield* Effect.tryPromise({
        try: () => navigator.gpu.requestAdapter(),
        catch: () => new NoGpu({ isRefused: true }),
      });
      if (!adapter) return yield* new NoGpu({ isRefused: true });
      // The defaults are lower than what medium format photos need.
      const {
        maxTextureDimension2D,
        maxBufferSize,
        maxStorageBufferBindingSize,
      } = adapter.limits;
      return yield* Effect.tryPromise({
        try: () =>
          adapter.requestDevice({
            requiredLimits: {
              maxTextureDimension2D,
              maxBufferSize,
              maxStorageBufferBindingSize,
            },
          }),
        catch: () => new NoGpu({ isRefused: true }),
      });
    }),
    (device) => Effect.sync(() => device.destroy()),
  );
