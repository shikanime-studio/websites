import type { TgpuRoot } from "typegpu";
import type { Framing, Size } from "./framing";
import type { Coverage, Overlay } from "./overlay";
import type { ColorPlugin, Point, RenderPlugin, WorkingTexture } from "./plugin";
import tgpu, { common, d, std } from "typegpu";
import { FramingSchema, placeIn, toShaderFraming } from "./framing";
import { coverageAt, CoverageSchema, toCoverage } from "./overlay";
import { paramValues, WorkingFormat } from "./plugin";

const Range = d.struct({ first: d.u32, end: d.u32, masked: d.u32 });

/** An overlay as the shader sees it: a field per color plugin. */
type ShaderOverlay = { coverage: Coverage } & Record<string, never>;

const mapValues = <A, B>(
  source: Readonly<Record<string, A>>,
  map: (value: A) => B,
): Record<string, B> =>
  Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, map(value)]),
  );

function overlaySchema(plugins: readonly ColorPlugin[]) {
  const modules = Object.fromEntries(
    plugins.map(({ id, params }) => [id, d.struct(mapValues(params, () => d.f32))]),
  );
  return d.struct({ coverage: CoverageSchema, ...modules });
}

/**
 * The color stage: one shader holding every color plugin, which walks a range
 * of overlays. Also the pass that lays a separately drawn overlay on the image.
 */
export function createDevelopShaders(plugins: readonly RenderPlugin[]) {
  const colorPlugins = plugins.filter((plugin) => plugin.kind === "color");
  const OverlaySchema = overlaySchema(colorPlugins);

  const layout = tgpu.bindGroupLayout({
    range: { uniform: Range },
    framing: { uniform: FramingSchema },
    overlays: { storage: d.arrayOf(OverlaySchema) },
    source: { texture: d.texture2d(d.f32) },
  });
  const compositeLayout = tgpu.bindGroupLayout({
    drawn: { texture: d.texture2d(d.f32) },
  });

  // The plugin list is known when the shader is generated, so this loop is
  // unrolled into one call per plugin.
  const byId = Object.fromEntries(colorPlugins.map((p) => [p.id, p]));
  const ids = colorPlugins.map(({ id }) => id);

  const applyModules = (source: d.v3f, index: number, at: Point): d.v3f => {
    "use gpu";
    let color = d.vec3f(source);
    for (const id of tgpu.unroll(ids)) {
      const overlay = layout.$.overlays[index] as unknown as ShaderOverlay;
      color = byId[id]!.apply(color, overlay[id]!, at);
    }
    return color;
  };

  const develop = tgpu.fragmentFn({
    in: { uv: d.vec2f, position: d.builtin.position },
    out: d.vec4f,
  })(({ uv, position }) => {
    "use gpu";
    const source = std.textureLoad(
      layout.$.source,
      d.vec2u(position.xy),
      0,
    );
    const at = placeIn(layout.$.framing, uv);
    let color = d.vec3f(source.xyz);
    for (let i = d.u32(layout.$.range.first); i < layout.$.range.end; i++) {
      const developed = applyModules(color, i, at);
      let amount = d.f32(1);
      if (layout.$.range.masked === 1) {
        amount = coverageAt(layout.$.overlays[i]!.coverage, at);
      }
      color = std.mix(color, developed, amount);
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
    const at = placeIn(layout.$.framing, uv);
    const overlay = layout.$.overlays[layout.$.range.first]!;
    return std.mix(below, drawn, coverageAt(overlay.coverage, at));
  });

  return {
    colorPlugins,
    OverlaySchema,
    layout,
    compositeLayout,
    develop,
    composite,
  };
}

/** The color stage on a device. */
export function createDevelopStage(
  root: TgpuRoot,
  plugins: readonly RenderPlugin[],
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
    });

  return {
    /** Tell the draws that follow which part of the photo they are of. */
    setFraming(frame: Framing, photo: Size, drawnWidth: number) {
      framing.write(toShaderFraming(frame, photo, drawnWidth));
    },
    /** Send a stack to the GPU; the draws that follow refer to it by index. */
    setOverlays(overlays: readonly Overlay[]) {
      if (overlays.length === 0) return;
      if (overlays.length !== capacity) {
        overlayBuffer.destroy();
        capacity = overlays.length;
        overlayBuffer = newOverlays(capacity);
      }
      const values = overlays.map((overlay) => ({
        coverage: toCoverage(overlay),
        ...Object.fromEntries(
          shaders.colorPlugins.map((plugin) => [
            plugin.id,
            paramValues(plugin, overlay.modules),
          ]),
        ),
      }));
      // The schema is built from the plugins, which types cannot follow.
      overlayBuffer.write(values as never);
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
        .with(group)
        .withColorAttachment({ view: output })
        .draw(3);
    },
  };
}
