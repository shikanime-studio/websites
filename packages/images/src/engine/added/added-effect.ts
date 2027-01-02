import type { TgpuRoot } from "typegpu";
import type { Graph } from "../graph/graph";
import type { Size } from "../passes/framing";
import type {
  Params,
  PassInput,
  PassPlugin,
  Picture,
  WorkingTexture,
} from "../plugin";
import type { CurvesData } from "./effect-curves";
import type { PassesPlan, PassStep } from "./effect-passes";
import { Record, Schema } from "effect";
import { d } from "typegpu";
import { overlaysOf } from "../graph/graph";
import { MostPictures, PictureIdSchema } from "../graph/picture-id";
import { isActive, paramValues, Stages, WorkingFormat } from "../plugin";
import { LevelTable, levelTable } from "../plugins/level-curve";
import {
  curvesAsControls,
  curvesAsParams,
  CurvesSchema,
} from "./effect-curves";
import {
  DrawingSchema,
  EffectFormat,
  effectLayoutOf,
  EffectTile,
  paramsInShader,
  paramsSchemaOf,
  passesLayoutOf,
  passInShader,
  pictureInShader,
  picturesLayoutOf,
  samplerLayout,
} from "./effect-layout";
import {
  drawsOf,
  furthest,
  MostDraws,
  MostKept,
  mostKept,
  MostPasses,
  readsWhatIsThere,
  stepsOf,
} from "./effect-passes";
import { limitLoops, MostRounds, RoundsName } from "./limit-loops";
import { Name, Paragraphs, Words } from "./names";
import { sliderOf, trackFrom, trackSchema } from "./slider-looks";

/**
 * An effect that someone added, as data: its sliders, and a shader as text. It
 * comes from code that nobody here has read, so nothing of it is taken for
 * granted. A shader can only draw: it reaches no file, page or network.
 */

export const SliderSchema = Schema.Struct({
  label: Words(40),
  default: Schema.Finite,
  min: Schema.Finite,
  max: Schema.Finite,
  step: Schema.Finite.check(Schema.isGreaterThan(0)),
  group: Schema.optionalKey(Words(40)),
  track: Schema.optionalKey(trackSchema(Name)),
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

const NoLess = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0));

/**
 * How far from a pixel the effect looks, in thousandths of the longest side of
 * the photo: a number, or the slider that says it. Or as many pixels of the
 * drawing, whatever the size of the photo.
 */
const ReachSchema = Schema.Union([
  NoLess,
  Name,
  Schema.Struct({ pixels: NoLess }),
]);
export type Reach = typeof ReachSchema.Type;

/** What is drawn before the effect itself, for it to read. */
const PassesSchema = Schema.Record(
  Name,
  Schema.Struct({
    reach: Schema.optionalKey(ReachSchema),
    times: Schema.optionalKey(
      Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: MostDraws })),
    ),
  }),
).check(Schema.isMaxProperties(MostPasses));

/** The pictures that an effect draws with, by what is in them. */
const PicturesSchema = Schema.Record(
  Name,
  Schema.Struct({ id: PictureIdSchema }),
).check(Schema.isMaxProperties(MostPictures));

const MostWheels = 8;

/** A hue by its direction, and how much of it by the distance. */
const WheelSchema = Schema.Struct({
  kind: Schema.Literal("wheel"),
  label: Words(40),
  group: Schema.optionalKey(Words(40)),
  hue: Name,
  amount: Name,
  /** Shown under the wheel. */
  level: Schema.optionalKey(Name),
  /** Of which tone it is about, for one that can be moved. */
  place: Schema.optionalKey(Name),
});

/** All sliders that are named, apart from their own names. */
const slidersNamed = ({
  sliders,
  reach,
  passes = {},
  controls = [],
  curves = {},
}: {
  readonly sliders: typeof SlidersSchema.Type;
  readonly reach?: Reach;
  readonly passes?: typeof PassesSchema.Type;
  readonly controls?: ReadonlyArray<typeof WheelSchema.Type>;
  readonly curves?: CurvesData;
}) => [
  ...Object.values(curves).flatMap(({ points }) =>
    points.map(({ slider }) => slider),
  ),
  ...[reach, ...Object.values(passes).map((pass) => pass.reach)].filter(
    (far) => typeof far === "string",
  ),
  ...Object.values(sliders).flatMap(({ track }) => sliderOf(track) ?? []),
  ...controls.flatMap(({ hue, amount, level, place }) =>
    [hue, amount, level, place].filter((name) => name !== undefined),
  ),
];

/** What an effect says of itself. */
export const EffectDeclarationSchema = Schema.Struct({
  id: Name,
  label: Words(40),
  /** The name of a Lucide icon. */
  icon: Schema.optionalKey(Words(40)),
  hint: Schema.optionalKey(Words(300)),
  /** How to go about it, for its page in the guide. */
  guide: Schema.optionalKey(Paragraphs),
  workspace: Schema.optionalKey(Schema.Literals(["color", "effects"])),
  stage: Schema.optionalKey(Schema.Literals(Stages)),
  sliders: SlidersSchema,
  controls: Schema.optionalKey(
    Schema.Array(WheelSchema).check(Schema.isMaxLength(MostWheels)),
  ),
  /** For an effect of colors. */
  curves: Schema.optionalKey(CurvesSchema),
  /** Whether each slider and control can be an edit of its own. */
  apart: Schema.optionalKey(Schema.Literal(true)),
  reach: Schema.optionalKey(ReachSchema),
  passes: Schema.optionalKey(PassesSchema),
  pictures: Schema.optionalKey(PicturesSchema),
}).check(
  Schema.makeFilter(
    (declaration) =>
      slidersNamed(declaration).every((name) =>
        Object.hasOwn(declaration.sliders, name),
      ) ||
      "reach, controls, curves and tracks can only name sliders of the effect",
  ),
  Schema.makeFilter(
    ({ sliders, curves = {} }) =>
      !Object.keys(curvesAsParams(curves, sliders)).some((name) =>
        Object.hasOwn(sliders, name),
      ) || "a slider can't be called like a point that is placed on a curve",
  ),
);
export type EffectDeclaration = typeof EffectDeclarationSchema.Type;

/** Far more than anyone writes by hand. */
const MostCode = 200_000;

/** In WGSL, for the places of `effectLayoutOf` and `passesLayoutOf`. */
const CodeSchema = Schema.String.check(
  Schema.isBetweenLength(1, MostCode),
  Schema.makeFilter(
    (code) => !code.includes(RoundsName) || `${RoundsName} is a name of Fade`,
  ),
);

/** The passes that a shader reads. */
const ReadsSchema = Schema.Array(Name).check(Schema.isMaxLength(MostPasses));

export const AddedEffectSchema = Schema.Struct({
  format: Schema.Literal(EffectFormat),
  declaration: EffectDeclarationSchema,
  /** Of the last pass, which draws the photo. */
  code: CodeSchema,
  reads: Schema.optionalKey(ReadsSchema),
  /**
   * For one that makes each color from that color alone: the same as a function,
   * to be drawn together with others like it.
   */
  colors: Schema.optionalKey(CodeSchema),
  /** Of those before it, in the order in which the effect names them. */
  passes: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({ name: Name, code: CodeSchema, reads: ReadsSchema }),
    ).check(Schema.isMaxLength(MostPasses)),
  ),
}).check(
  Schema.makeFilter((effect) => {
    const said = Object.keys(effect.declaration.passes ?? {});
    const made = (effect.passes ?? []).map(({ name }) => name);
    if (said.join() !== made.join()) return "each pass must have a shader";
    if (effect.declaration.curves && effect.colors === undefined) {
      return "only an effect of colors has curves";
    }
    const plan = planOf(effect);
    if (!readsWhatIsThere(plan)) return "a pass can only read those before it";
    if (drawsOf(plan) > MostDraws) {
      return `the passes must be drawn less than ${MostDraws} times in all`;
    }
    return (
      mostKept(plan) <= MostKept ||
      `no more than ${MostKept} drawings can be kept at once`
    );
  }),
);
export type AddedEffect = typeof AddedEffectSchema.Type;

function planOf({
  declaration,
  passes = [],
  reads = [],
}: Pick<AddedEffect, "declaration" | "passes" | "reads">): PassesPlan {
  return {
    passes: passes.map(({ name, reads }) => ({
      ...{ name, reads },
      times: declaration.passes?.[name]?.times ?? 1,
    })),
    reads,
  };
}

/** A thousandth of the longest side, in pixels of a drawing of the photo. */
export const unitOf = (photo: PassInput<never>["photo"]): number =>
  Math.max(photo.width, photo.height) / 1000;

/** How far that is, in pixels of a drawing of the photo. */
export function pixelsOf(
  reach: Reach,
  { params, photo }: Pick<PassInput<PassPlugin["params"]>, "params" | "photo">,
): number {
  if (typeof reach === "object") return reach.pixels;
  const units = typeof reach === "string" ? (params[reach] ?? 0) : reach;
  return Math.abs(units) * unitOf(photo);
}

/** Drawings of one size that are used again, until all are let go. */
function createDrawings(root: TgpuRoot, { width, height }: Size) {
  const all: WorkingTexture[] = [];
  const free: WorkingTexture[] = [];
  return {
    take(): WorkingTexture {
      const again = free.pop();
      if (again) return again;
      const made = root
        .createTexture({ size: [width, height], format: WorkingFormat })
        .$usage("sampled", "storage", "render");
      all.push(made);
      return made;
    },
    release: (drawing: WorkingTexture) => free.push(drawing),
    destroy: () => all.forEach((drawing) => drawing.destroy()),
  };
}

/** How many groups there are after the first. That of passes can be empty. */
const groupsAfter = ({
  passNames,
  pictures,
}: Readonly<Record<"passNames" | "pictures", readonly unknown[]>>): number =>
  pictures.length > 0 ? 3 : passNames.length > 0 ? 1 : 0;

/** The shaders of an effect, and the places that they read from. */
function createShaders(root: TgpuRoot, effect: AddedEffect) {
  const { device } = root;
  const names = Object.keys(effect.declaration.sliders);
  const plan = planOf(effect);
  const steps = stepsOf(plan);
  const passNames = plan.passes.map(({ name }) => name);
  const pictures = Object.entries(effect.declaration.pictures ?? {});
  const curves = curvesAsControls(effect.declaration.curves ?? {});
  const layout = effectLayoutOf(names, curves.length > 0);
  const passesLayout = passesLayoutOf(passNames);
  const picturesLayout = picturesLayoutOf(pictures.map(([name]) => name));
  // With places of our own, a shader that asks for others does not start.
  const pipelineLayout = device.createPipelineLayout({
    bindGroupLayouts: [
      root.unwrap(layout),
      ...[passesLayout, picturesLayout, samplerLayout]
        .slice(0, groupsAfter({ passNames, pictures }))
        .map((one) => root.unwrap(one)),
    ],
  });
  // However often it draws, a pixel takes no longer than that of one pass may.
  const rounds = Math.floor(MostRounds / drawsOf(plan));
  const pipelineOf = (code: string) =>
    device.createComputePipeline({
      layout: pipelineLayout,
      compute: {
        module: device.createShaderModule({ code: limitLoops(code, rounds) }),
      },
    });
  const last = pipelineOf(effect.code);
  const pipelines = new Map(
    (effect.passes ?? [])
      .filter(({ name }) => steps.some((step) => step.name === name))
      .map(({ name, code }) => [name, pipelineOf(code)]),
  );
  return {
    ...{ names, curves, steps, passNames, pictures, last, pipelines },
    ...{ layout, passesLayout, picturesLayout },
  };
}
type Shaders = ReturnType<typeof createShaders>;

type EffectPass = PassInput<PassPlugin["params"]>;
/** What each pass of an effect has drawn, as long as another one reads it. */
type Kept = ReadonlyMap<string, WorkingTexture>;

/** Lets a shader draw every tile of a picture, reading from some groups. */
function dispatch(
  { device }: TgpuRoot,
  pipeline: GPUComputePipeline,
  groups: readonly GPUBindGroup[],
  { width, height }: Size,
) {
  const encoder = device.createCommandEncoder();
  const computing = encoder.beginComputePass();
  computing.setPipeline(pipeline);
  groups.forEach((group, at) => computing.setBindGroup(at, group));
  computing.dispatchWorkgroups(
    Math.ceil(width / EffectTile),
    Math.ceil(height / EffectTile),
  );
  computing.end();
  // Each on its own: they share the buffer that says which round it is.
  device.queue.submit([encoder.finish()]);
}

type PictureOf = (id: string) => Picture | null;

/** The pictures of an effect, which are all there when it draws. */
function createPictureGroups(
  root: TgpuRoot,
  { pictures, picturesLayout }: Shaders,
) {
  const smooth = root.createSampler({
    ...{ magFilter: "linear", minFilter: "linear", mipmapFilter: "linear" },
    ...{ addressModeU: "mirror-repeat", addressModeV: "mirror-repeat" },
  });
  return {
    smooth: root.createBindGroup(samplerLayout, { smooth }),
    of: (pictureOf: PictureOf) =>
      root.createBindGroup(
        picturesLayout,
        Object.fromEntries(
          pictures.flatMap(([name, { id }]) => {
            const picture = pictureOf(id);
            return picture ? [[pictureInShader(name), picture.view]] : [];
          }),
        ),
      ),
  };
}

/** What the sliders say, and how high they make the curves. */
function createValues(root: TgpuRoot, { names, curves }: Shaders) {
  const params = root.createBuffer(paramsSchemaOf(names)).$usage("uniform");
  const levels = root.createBuffer(LevelTable).$usage("uniform");
  return {
    // Only as many as the shader has.
    bound: { params, ...(curves.length > 0 && { levels }) },
    set: (values: EffectPass["params"]) => {
      params.write(paramsInShader(names, values));
      if (curves.length > 0) levels.write(levelTable(curves, values));
    },
  };
}

/** Runs one shader over the whole picture. */
function createRunner(root: TgpuRoot, shaders: Shaders) {
  const { passNames, layout, passesLayout } = shaders;
  const pictureGroups = createPictureGroups(root, shaders);
  const drawing = root.createBuffer(DrawingSchema).$usage("uniform");
  const { bound, set } = createValues(root, shaders);

  /** In place of what a pass can't read is the photo. */
  const passesGroup = (input: WorkingTexture, kept: Kept) =>
    root.createBindGroup(
      passesLayout,
      Object.fromEntries(
        passNames.map((name) => [
          passInShader(name),
          (kept.get(name) ?? input).createView(d.texture2d(d.f32)),
        ]),
      ),
    );
  const groupOf = (input: WorkingTexture, target: WorkingTexture) =>
    root.createBindGroup(layout, {
      ...{ drawing, ...bound },
      source: input.createView(d.texture2d(d.f32)),
      target: target.createView(
        d.textureStorage2d(WorkingFormat, "write-only"),
      ),
    });

  const run = (
    { input, frame, origin, photo, scale, pictureOf, ...size }: EffectPass,
    kept: Kept,
    pipeline: GPUComputePipeline,
    target: WorkingTexture,
    round = 0,
  ) => {
    drawing.write({
      size: d.vec2f(frame.width, frame.height),
      origin: d.vec2f(origin.x, origin.y),
      ...{ unit: unitOf(photo), round, scale },
    });
    // Only as many as the shader has.
    const others = [
      () => passesGroup(input, kept),
      () => pictureGroups.of(pictureOf),
      () => pictureGroups.smooth,
    ].slice(0, groupsAfter(shaders));
    const groups = [groupOf(input, target), ...others.map((make) => make())];
    const raw = groups.map((group) => root.unwrap(group));
    dispatch(root, pipeline, raw, size);
  };

  return {
    run,
    setParams: set,
  };
}

const createPass = (effect: AddedEffect) => (root: TgpuRoot) => {
  const shaders = createShaders(root, effect);
  const { steps, pictures, last, pipelines } = shaders;
  const { run, setParams } = createRunner(root, shaders);

  return (pass: EffectPass) => {
    if (pictures.some(([, { id }]) => pass.pictureOf(id) === null)) {
      // Without its picture, an effect leaves the photo as it is.
      pass.output.copyFrom(pass.input);
      return;
    }
    setParams(pass.params);
    const drawings = createDrawings(root, pass);
    const kept = new Map<string, WorkingTexture>();
    const drawStep = ({ name, times, done }: PassStep) => {
      for (let round = 0; round < times; round++) {
        const target = drawings.take();
        run(pass, kept, pipelines.get(name)!, target, round);
        const before = kept.get(name);
        if (before) drawings.release(before);
        kept.set(name, target);
      }
      for (const read of done) {
        drawings.release(kept.get(read)!);
        kept.delete(read);
      }
    };
    steps.forEach(drawStep);
    run(pass, kept, last, pass.output);
    drawings.destroy();
  };
};

/** Ids of the pictures that an effect draws with, each once. */
export const picturesOf = ({
  declaration: { pictures = {} },
}: Pick<AddedEffect, "declaration">): readonly string[] => [
  ...new Set(Object.values(pictures).map(({ id }) => id)),
];

/** The sliders of an effect as the engine knows parameters. */
export const slidersAsParams = (
  sliders: EffectDeclaration["sliders"],
): Params =>
  Record.map(sliders, ({ track, ...slider }) => ({
    ...slider,
    ...(track !== undefined && { track: trackFrom(track) }),
  }));

/** What an effect says of itself, as every plugin says it. */
export function saidBy({ sliders, curves = {}, ...rest }: EffectDeclaration) {
  const { reach: _reach, passes: _passes, pictures: _, ...said } = rest;
  return {
    ...said,
    controls: [...(said.controls ?? []), ...curvesAsControls(curves)],
    params: { ...slidersAsParams(sliders), ...curvesAsParams(curves, sliders) },
  };
}

/** An added effect as the engine knows all others. */
export function toRenderPlugin(effect: AddedEffect): PassPlugin {
  const { declaration } = effect;
  // One that makes each color from that color alone looks at nothing else.
  const own = effect.colors === undefined ? undefined : 0;
  const { reach = own, passes = {} } = declaration;
  const plan = planOf(effect);
  const isKnown = furthest(plan, (name) => {
    const far = name === null ? reach : passes[name]?.reach;
    return far === undefined ? undefined : 0;
  });
  return {
    ...saidBy(declaration),
    kind: "pass",
    pictures: picturesOf(effect),
    // Without it, all of the photo.
    ...(isKnown !== undefined && {
      reach: ({ params, photo }) => {
        const far = furthest(plan, (name) => {
          const own = name === null ? reach : passes[name]?.reach;
          return Math.ceil(pixelsOf(own ?? 0, { params, photo }));
        });
        const pixels = far ?? Infinity;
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
