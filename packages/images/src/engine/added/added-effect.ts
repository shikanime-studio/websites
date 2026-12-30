import type { TgpuRoot } from "typegpu";
import type { Graph } from "../graph/graph";
import type { PassInput, PassPlugin } from "../plugin";
import { Schema } from "effect";
import { d } from "typegpu";
import { overlaysOf } from "../graph/graph";
import {
  isActive,
  ParamName,
  paramValues,
  Stages,
  WorkingFormat,
} from "../plugin";
import {
  DrawingSchema,
  EffectFormat,
  effectLayoutOf,
  EffectTile,
  paramInShader,
  paramsSchemaOf,
} from "./effect-layout";
import { limitLoops, RoundsName } from "./limit-loops";

/**
 * An effect that someone added, as data: its sliders, and a shader as text. It
 * comes from code that nobody here has read, so nothing of it is taken for
 * granted. A shader can only draw: it reaches no file, page or network.
 */

const Words = (most: number) =>
  Schema.String.check(Schema.isTrimmed(), Schema.isBetweenLength(1, most));

const Name = Schema.String.check(
  Schema.isPattern(ParamName),
  Schema.isMaxLength(40),
  // Such as `constructor`, which every object has already.
  Schema.makeFilter((name) => !(name in {}) || "this name is taken"),
);

const SliderSchema = Schema.Struct({
  label: Words(40),
  default: Schema.Finite,
  min: Schema.Finite,
  max: Schema.Finite,
  step: Schema.Finite.check(Schema.isGreaterThan(0)),
  group: Schema.optionalKey(Words(40)),
}).check(
  Schema.makeFilter(
    ({ min, max, default: initial }) =>
      (min < max && initial >= min && initial <= max) ||
      "the default must be from min to max, and min below max",
  ),
);

const MostSliders = 32;

const SlidersSchema = Schema.Record(Name, SliderSchema).check(
  Schema.isMinProperties(1),
  Schema.isMaxProperties(MostSliders),
);

/**
 * How far from a pixel the effect looks, in thousandths of the longest side of
 * the photo: a number, or the slider that says it.
 */
const ReachSchema = Schema.Union([
  Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
  Name,
]);

/** What an effect says of itself. */
export const EffectDeclarationSchema = Schema.Struct({
  id: Name,
  label: Words(40),
  /** The name of a Lucide icon. */
  icon: Schema.optionalKey(Words(40)),
  hint: Schema.optionalKey(Words(300)),
  workspace: Schema.optionalKey(Schema.Literals(["color", "effects"])),
  stage: Schema.optionalKey(Schema.Literals(Stages)),
  sliders: SlidersSchema,
  reach: Schema.optionalKey(ReachSchema),
}).check(
  Schema.makeFilter(
    ({ sliders, reach }) =>
      typeof reach !== "string" ||
      Object.hasOwn(sliders, reach) ||
      "reach must be a number, or the name of a slider",
  ),
);
export type EffectDeclaration = typeof EffectDeclarationSchema.Type;

/** Far more than anyone writes by hand. */
const MostCode = 200_000;

export const AddedEffectSchema = Schema.Struct({
  format: Schema.Literal(EffectFormat),
  declaration: EffectDeclarationSchema,
  /** In WGSL, for the places of `effectLayoutOf`. */
  code: Schema.String.check(
    Schema.isBetweenLength(1, MostCode),
    Schema.makeFilter(
      (code) => !code.includes(RoundsName) || `${RoundsName} is a name of Fade`,
    ),
  ),
});
export type AddedEffect = typeof AddedEffectSchema.Type;

/** A thousandth of the longest side, in pixels of a drawing of the photo. */
export const unitOf = (photo: PassInput<never>["photo"]): number =>
  Math.max(photo.width, photo.height) / 1000;

const createPass =
  ({ declaration, code }: AddedEffect) =>
  (root: TgpuRoot) => {
    const { device } = root;
    const names = Object.keys(declaration.sliders);
    const layout = effectLayoutOf(names);
    // With places of our own, a shader that asks for others does not start.
    const pipeline = device.createComputePipeline({
      layout: device.createPipelineLayout({
        bindGroupLayouts: [root.unwrap(layout)],
      }),
      compute: {
        module: device.createShaderModule({ code: limitLoops(code) }),
      },
    });
    const drawing = root.createBuffer(DrawingSchema).$usage("uniform");
    const params = root.createBuffer(paramsSchemaOf(names)).$usage("uniform");

    return (pass: PassInput<PassPlugin["params"]>) => {
      const { input, output, width, height, frame, origin } = pass;
      drawing.write({
        size: d.vec2f(frame.width, frame.height),
        origin: d.vec2f(origin.x, origin.y),
        unit: unitOf(pass.photo),
      });
      params.write(
        Object.fromEntries(
          names.map((name) => [paramInShader(name), pass.params[name] ?? 0]),
        ),
      );
      const group = root.createBindGroup(layout, {
        ...{ drawing, params },
        source: input.createView(d.texture2d(d.f32)),
        target: output.createView(
          d.textureStorage2d(WorkingFormat, "write-only"),
        ),
      });
      const encoder = device.createCommandEncoder();
      const run = encoder.beginComputePass();
      run.setPipeline(pipeline);
      run.setBindGroup(0, root.unwrap(group));
      run.dispatchWorkgroups(
        Math.ceil(width / EffectTile),
        Math.ceil(height / EffectTile),
      );
      run.end();
      device.queue.submit([encoder.finish()]);
    };
  };

/** An added effect as the engine knows all others. */
export function toRenderPlugin(effect: AddedEffect): PassPlugin {
  const { reach, sliders, ...declaration } = effect.declaration;
  return {
    ...declaration,
    params: sliders,
    kind: "pass",
    // Without it, all of the photo.
    ...(reach !== undefined && {
      reach: ({ params, photo }) => {
        const far = typeof reach === "string" ? (params[reach] ?? 0) : reach;
        const pixels = Math.ceil(Math.abs(far) * unitOf(photo));
        return { width: pixels, height: pixels };
      },
    }),
    create: createPass(effect),
  };
}

/** Ids of the effects that these edits change something with. */
export const addedIn = (
  graph: Graph,
  added: readonly AddedEffect[],
): readonly string[] =>
  added
    .filter((effect) => {
      const plugin = toRenderPlugin(effect);
      return overlaysOf(graph).some(
        ({ modules, opacity }) => opacity > 0 && isActive(plugin, modules),
      );
    })
    .map(({ declaration }) => declaration.id);

/** The settings to try an effect with: as it starts, and all the way up. */
export const trialsOf = ({
  declaration,
}: AddedEffect): ReadonlyArray<Record<string, number>> => {
  const plugin = toRenderPlugin({
    declaration,
    format: EffectFormat,
    code: "",
  });
  const all = (side: "min" | "max") =>
    Object.fromEntries(
      Object.entries(declaration.sliders).map(([name, spec]) => [
        name,
        spec[side],
      ]),
    );
  return [paramValues(plugin, {}), all("min"), all("max")];
};
