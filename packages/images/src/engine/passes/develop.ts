import type { TgpuRoot } from "typegpu";
import type { Coverage, Overlay } from "../graph/overlay";
import type {
  ColorPlugin,
  Point,
  RenderPlugin,
  WorkingTexture,
} from "../plugin";
import type { PeopledPhoto } from "./people";
import type { ReshapeStage } from "./reshape";
import tgpu, { common, d, std } from "typegpu";
import { luma } from "../color-math";
import {
  coverageAt,
  CoverageSchema,
  MaskKind,
  toCoverage,
} from "../graph/overlay";
import { isActive, shaderValues, WorkingFormat } from "../plugin";
import { createBrushStage } from "./brush";
import { FramingSchema, placeIn, toShaderFraming } from "./framing";
import { createPeopleStage } from "./people";
import { takenPointOf } from "./reshape";

const Range = d.struct({ first: d.u32, end: d.u32, masked: d.u32 });

/** An overlay as the shader sees it: a field per color plugin. */
type ShaderOverlay = { coverage: Coverage; used: number } & Record<
  string,
  never
>;

/**
 * A color as a texture keeps it. It is rounded after every overlay, so that it
 * is the same whether they are drawn in one go or some were drawn before.
 */
export const asKept = (color: d.v3f): d.v3f => {
  "use gpu";
  const redGreen = std.unpack2x16float(std.pack2x16float(color.xy));
  const blue = std.unpack2x16float(std.pack2x16float(d.vec2f(color.z, 0)));
  return d.vec3f(redGreen, blue.x);
};

/** As many color plugins as `used` has bits. */
const MostColors = 32;

const mapValues = <A, B>(
  source: Readonly<Record<string, A>>,
  map: (value: A) => B,
): Record<string, B> =>
  Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, map(value)]),
  );

function overlaySchema(plugins: readonly ColorPlugin[]) {
  const modules = Object.fromEntries(
    plugins.map(({ id, params, prepared }) => [
      id,
      prepared?.schema ?? d.struct(mapValues(params, () => d.f32)),
    ]),
  );
  return d.struct({
    coverage: CoverageSchema,
    /** A bit for each color plugin that does something in it. */
    used: d.u32,
    ...modules,
  });
}

/**
 * The color stage: one shader holding every color plugin, which walks a range
 * of overlays. Also the pass that lays a separately drawn overlay on the image.
 */
export function createDevelopShaders(plugins: readonly RenderPlugin[]) {
  const colorPlugins = plugins.filter((plugin) => plugin.kind === "color");
  if (colorPlugins.length > MostColors) {
    throw new Error(`There are more than ${MostColors} color plugins`);
  }
  const OverlaySchema = overlaySchema(colorPlugins);

  const layout = tgpu.bindGroupLayout({
    range: { uniform: Range },
    framing: { uniform: FramingSchema },
    overlays: { storage: d.arrayOf(OverlaySchema) },
    source: { texture: d.texture2d(d.f32) },
    masks: { texture: d.texture2dArray(d.f32) },
    people: { texture: d.texture2dArray(d.f32) },
    linear: { sampler: "filtering" },
  });
  const compositeLayout = tgpu.bindGroupLayout({
    drawn: { texture: d.texture2d(d.f32) },
  });
  const revealLayout = tgpu.bindGroupLayout({
    /** What the overlay is given to change. */
    given: { texture: d.texture2d(d.f32) },
  });

  // The plugin list is known when the shader is generated, so this loop is
  // unrolled into one call per plugin.
  const byId = Object.fromEntries(colorPlugins.map((p) => [p.id, p]));
  const ids = colorPlugins.map(({ id }) => id);
  const bits = Object.fromEntries(ids.map((id, i) => [id, i]));

  const applyModules = (source: d.v3f, index: number, at: Point): d.v3f => {
    "use gpu";
    let color = d.vec3f(source);
    for (const id of tgpu.unroll(ids)) {
      // The schema is built from the plugins, which types cannot follow, and
      // nothing can be checked in a shader.
      // eslint-disable-next-line ts/consistent-type-assertions
      const overlay = layout.$.overlays[index] as unknown as ShaderOverlay;
      // Most overlays use one or two, and each takes time for every pixel.
      if (((overlay.used >> bits[id]!) & 1) === 1) {
        color = byId[id]!.apply(color, overlay[id]!, at);
      }
    }
    return color;
  };

  const coverage = (index: number, at: Point, color: d.v3f): number => {
    "use gpu";
    const mask = layout.$.overlays[index]!.coverage;
    let painted = d.f32(0);
    if (mask.kind === MaskKind.brush) {
      painted = std.textureSampleLevel(
        layout.$.masks,
        layout.$.linear,
        at.uv,
        mask.layer,
        0,
      ).x;
    } else if (mask.kind === MaskKind.people) {
      painted = std.textureSampleLevel(
        layout.$.people,
        layout.$.linear,
        at.uv,
        mask.layer,
        0,
      ).x;
    }
    return coverageAt(mask, at, painted, color);
  };

  const develop = tgpu.fragmentFn({
    in: { uv: d.vec2f, position: d.builtin.position },
    out: d.vec4f,
  })(({ uv, position }) => {
    "use gpu";
    const source = std.textureLoad(layout.$.source, d.vec2u(position.xy), 0);
    const at = takenPointOf(placeIn(layout.$.framing, uv));
    let color = d.vec3f(source.xyz);
    for (let i = d.u32(layout.$.range.first); i < layout.$.range.end; i++) {
      const developed = applyModules(color, i, at);
      let amount = d.f32(1);
      if (layout.$.range.masked === 1) {
        amount = coverage(i, at, color);
      }
      color = asKept(std.mix(color, developed, amount));
    }
    return d.vec4f(color, source.w);
  });

  const composite = tgpu.fragmentFn({
    in: { uv: d.vec2f, position: d.builtin.position },
    out: d.vec4f,
  })(({ uv, position }) => {
    "use gpu";
    const pixel = d.vec2u(position.xy);
    const below = std.textureLoad(layout.$.source, pixel, 0);
    const drawn = std.textureLoad(compositeLayout.$.drawn, pixel, 0);
    const at = takenPointOf(placeIn(layout.$.framing, uv));
    return std.mix(below, drawn, coverage(layout.$.range.first, at, below.xyz));
  });

  /** What a mask covers, as if its overlay were at full opacity. */
  const cover = tgpu.fragmentFn({
    in: { uv: d.vec2f, position: d.builtin.position },
    out: d.vec4f,
  })(({ uv, position }) => {
    "use gpu";
    const below = std.textureLoad(layout.$.source, d.vec2u(position.xy), 0);
    const index = layout.$.range.first;
    const opacity = layout.$.overlays[index]!.coverage.opacity;
    const at = takenPointOf(placeIn(layout.$.framing, uv));
    const amount = coverage(index, at, below.xyz);
    return d.vec4f(amount / std.max(opacity, 0.0001));
  });

  /**
   * The image with a red veil over what a mask covers. A veil would hide which
   * colors a range takes, so with one the rest turns gray instead.
   */
  const reveal = tgpu.fragmentFn({
    in: { uv: d.vec2f, position: d.builtin.position },
    out: d.vec4f,
  })(({ uv, position }) => {
    "use gpu";
    const pixel = d.vec2u(position.xy);
    const image = std.textureLoad(layout.$.source, pixel, 0);
    const given = std.textureLoad(revealLayout.$.given, pixel, 0);
    const index = layout.$.range.first;
    const at = takenPointOf(placeIn(layout.$.framing, uv));
    const amount = coverage(index, at, given.xyz);
    let color = std.mix(image.xyz, d.vec3f(1, 0.1, 0.1), amount * 0.55);
    if (layout.$.overlays[index]!.coverage.range.isLimited === 1) {
      color = std.mix(d.vec3f(luma(image.xyz) * 0.6), image.xyz, amount);
    }
    return d.vec4f(color, image.w);
  });

  /** The bits of the plugins that an overlay uses. */
  const usedIn = ({ modules }: Pick<Overlay, "modules">): number =>
    colorPlugins.reduce(
      (used, plugin, i) =>
        // As a number without a sign, which the last bit would be.
        isActive(plugin, modules) ? (used | (1 << i)) >>> 0 : used,
      0,
    );

  return {
    colorPlugins,
    usedIn,
    OverlaySchema,
    layout,
    compositeLayout,
    revealLayout,
    develop,
    composite,
    cover,
    reveal,
  };
}

/** The color stage on a device. */
export function createDevelopStage(
  root: TgpuRoot,
  plugins: readonly RenderPlugin[],
  reshape: ReshapeStage,
) {
  const shaders = createDevelopShaders(plugins);
  const targets = { format: WorkingFormat } as const;
  const vertex = common.fullScreenTriangle;
  const develop = root.createRenderPipeline({
    vertex,
    fragment: shaders.develop,
    targets,
  });
  const composite = root.createRenderPipeline({
    vertex,
    fragment: shaders.composite,
    targets,
  });
  const cover = root.createRenderPipeline({
    vertex,
    fragment: shaders.cover,
    targets,
  });
  const reveal = root.createRenderPipeline({
    vertex,
    fragment: shaders.reveal,
    targets,
  });
  const brush = createBrushStage(root);
  const people = createPeopleStage(root);
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
  });
  const range = root.createBuffer(Range).$usage("uniform");
  const framing = root.createBuffer(FramingSchema).$usage("uniform");
  const newOverlays = (count: number) =>
    root
      .createBuffer(d.arrayOf(shaders.OverlaySchema, count))
      .$usage("storage");
  let capacity = 0;
  let overlayBuffer = newOverlays(1);

  const bind = (source: WorkingTexture) =>
    root.createBindGroup(shaders.layout, {
      range,
      framing,
      overlays: overlayBuffer,
      source: source.createView(d.texture2d(d.f32)),
      ...{ masks: brush.view(), people: people.view(), linear },
    });

  return {
    /** Tell the draws that follow which part of the photo they are of. */
    setFraming(...args: Parameters<typeof toShaderFraming>) {
      framing.write(toShaderFraming(...args));
    },
    /** Send a stack to the GPU; the draws that follow refer to it by index. */
    setOverlays(overlays: readonly Overlay[], photo: PeopledPhoto) {
      const painted = brush.update(photo, overlays);
      const found = people.update(photo, overlays);
      if (overlays.length === 0) return;
      if (overlays.length !== capacity) {
        overlayBuffer.destroy();
        capacity = overlays.length;
        overlayBuffer = newOverlays(capacity);
      }
      const values = overlays.map((overlay, index) => ({
        coverage: toCoverage(
          overlay,
          (overlay.mask.kind === "people" ? found : painted)[index],
        ),
        used: shaders.usedIn(overlay),
        ...Object.fromEntries(
          shaders.colorPlugins.map((plugin) => [
            plugin.id,
            shaderValues(plugin, overlay.modules),
          ]),
        ),
      }));
      overlayBuffer.write(values);
    },
    /** Color overlays `from` to `to`, each through its mask unless told not. */
    draw(
      input: WorkingTexture,
      output: WorkingTexture,
      from: number,
      to: number,
      masked: boolean,
    ) {
      range.write({ first: from, end: to, masked: Number(masked) });
      develop
        .with(bind(input))
        .with(reshape.group())
        .withColorAttachment({ view: output })
        .draw(3);
    },
    /** Draw what the mask of one overlay covers of `below`. */
    cover(below: WorkingTexture, output: WorkingTexture, index: number) {
      range.write({ first: index, end: index + 1, masked: 1 });
      cover
        .with(bind(below))
        .with(reshape.group())
        .withColorAttachment({ view: output })
        .draw(3);
    },
    /** Lay `drawn` over `below`, through the mask of one overlay. */
    composite(
      below: WorkingTexture,
      drawn: WorkingTexture,
      output: WorkingTexture,
      index: number,
    ) {
      range.write({ first: index, end: index + 1, masked: 1 });
      const group = root.createBindGroup(shaders.compositeLayout, {
        drawn: drawn.createView(d.texture2d(d.f32)),
      });
      composite
        .with(bind(below))
        .with(reshape.group())
        .with(group)
        .withColorAttachment({ view: output })
        .draw(3);
    },
    /**
     * Show where the mask of an overlay is, as strong as its opacity. `given` is
     * what that overlay had to change.
     */
    reveal(
      input: WorkingTexture,
      given: WorkingTexture,
      output: WorkingTexture,
      index: number,
    ) {
      range.write({ first: index, end: index + 1, masked: 1 });
      const group = root.createBindGroup(shaders.revealLayout, {
        given: given.createView(d.texture2d(d.f32)),
      });
      reveal
        .with(bind(input))
        .with(reshape.group())
        .with(group)
        .withColorAttachment({ view: output })
        .draw(3);
    },
  };
}
