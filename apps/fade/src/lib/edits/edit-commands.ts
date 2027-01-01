import type {
  ColorRange,
  ModuleSettings,
  ParamSpec,
} from "@shikanime-studio/images";
import type { Graph, PeopleEdit } from "./edit-graph";
import type { Author, PhotoEdits, Stamp } from "./edits";
import {
  aiFill,
  BlendModeSchema,
  ColorRangeSchema,
  crop,
  lens,
  MaskSchema,
  ModuleSettingsSchema,
  PictureIdSchema,
  ReshapeStrokeSchema,
  SpotSchema,
} from "@shikanime-studio/images";
import { Result, Schema } from "effect";
import { findPlugin } from "../plugins/plugins";
import { hasArea, placeLayer } from "./areas";
import {
  FewestBranches,
  isSplit,
  layersIn,
  PeopleEditSchema,
  placesIn,
  stepsIn,
} from "./edit-graph";
import {
  addBranch,
  addLayer,
  addSplit,
  commit,
  describeChange,
  fillLayer,
  forkFrom,
  GlobalLayerId,
  hasOtherPicture,
  joinSplit,
  maskKindOf,
  moveStep,
  namePoint,
  NewLayerKinds,
  patchLayer,
  patchSplit,
  PlaceKinds,
  removeBranch,
  removeStep,
  replaceDraft,
  setModules,
  setParam,
  showVersion,
  splitOf,
  switchFork,
} from "./edits";
import { PinSchema, pinVersion, writeNote, writeTitle } from "./marks";
import { holderOf, partIn, setPart } from "./photo-parts";
import { givePreset, presetStepOf, takePreset } from "./preset-step";

/**
 * Everything that can be done to the edits of a photo, as data. The interface
 * and whatever else edits photos both go through `run`, so a command says all
 * that it needs: which overlay it changes, and not "the selected one".
 *
 * What a command can hold is checked by its schema. Whether it makes sense for
 * these edits is checked by `run`, which answers with a refusal if not.
 */

const Side = Schema.optionalKey(Schema.Finite);
const Text = Schema.String.check(Schema.isMinLength(1));

/** More would not fit beside its slider. */
export const LongestPointName = 40;

/** What a new step can say of itself. Its name is numbered if it is taken. */
const newStep = {
  id: Schema.optionalKey(Text),
  name: Schema.optionalKey(Text),
  /** The step it follows, or the branch it starts. By default it goes last. */
  after: Schema.optionalKey(Schema.String),
};

/** The commands that change the draft. Several can be run as one. */
export const DraftCommandSchema = Schema.TaggedUnion({
  /** Set one parameter of a module. */
  adjust: {
    layer: Schema.String,
    module: Schema.String,
    param: Schema.String,
    value: Schema.Finite,
  },
  /**
   * Call a point of a curve, or a wheel, something else. `param` is what its
   * slider sets, for a wheel how much of its hue there is. An empty name brings
   * back the usual one.
   */
  namePoint: {
    layer: Schema.String,
    module: Schema.String,
    param: Schema.String,
    name: Schema.String.check(Schema.isMaxLength(LongestPointName)),
  },
  /** A photo has one crop, in a step of its own, so this names no overlay. */
  crop: {
    patch: Schema.Struct({
      left: Side,
      top: Side,
      right: Side,
      bottom: Side,
      turns: Side,
      mirrored: Side,
      angle: Side,
    }),
  },
  /** Heal these spots of the photo, and no others. */
  heal: { spots: Schema.Array(SpotSchema) },
  /**
   * Cover what a painted overlay shows with a picture that was made for it, or
   * with null no more. The picture has to be one that this device keeps, and
   * `area` says where it lies, in fractions of the photo as it was taken.
   */
  fillLayer: {
    layer: Schema.String,
    filling: Schema.NullOr(
      Schema.Struct({
        picture: PictureIdSchema,
        area: Schema.Struct({
          left: Schema.Finite,
          top: Schema.Finite,
          width: Schema.Finite,
          height: Schema.Finite,
        }),
      }),
    ),
  },
  /** Bend the photo with these strokes, and no others. */
  reshape: { strokes: Schema.Array(ReshapeStrokeSchema) },
  /**
   * Give an overlay these settings in place of its own. The crop is left as it
   * is, and so is the lens unless the overlay is the global one.
   */
  applyModules: { layer: Schema.String, modules: ModuleSettingsSchema },
  /**
   * Give the whole photo a preset, as a step under all that was done to it. It
   * takes the place of the one that is there, as a photo has one at a time.
   */
  applyPreset: {
    preset: Text,
    name: Text,
    modules: ModuleSettingsSchema,
    /** What it does to people, by masks that suit any photo. */
    people: Schema.optionalKey(Schema.Array(PeopleEditSchema)),
    id: Schema.optionalKey(Text),
  },
  /** How much of its preset the photo has, from 0 to 1. */
  setPresetStrength: { strength: Schema.Finite },
  removePreset: {},
  /**
   * A mask must be of the same kind. An overlay of the kind "range" is for
   * colors of the whole photo, and any other can have a range too. "skin",
   * "eyes", "teeth", "undereyes", "lips", "blush", "eyeshadow", "brows",
   * "haircolor", "clothescolor", "eyecolor", "eyeliner" and "contour" have a mask
   * of people, and retouch from the start. So do "neck", "hands", "nails", "redeyes",
   * "creases", which softens those in clothes, and "backdropcreases". So do
   * "wigshine", "flyaways" and "hairline", which mend a wig, "backdrop", which puts a color behind them,
   * and "blur", which blurs what is there. "relight" is for the whole photo, and
   * puts a lamp in it. "faceshape" has one of
   * faces, and changes nothing until the module "face" is set. "bodyshape" is the
   * same for bodies, with the module "body". One of the kind "whole" is for the
   * whole photo, for edits that are to be apart from those before. "aifill" is
   * for people to paint, who then have a picture made for that part.
   */
  addLayer: {
    kind: Schema.Literals(NewLayerKinds),
    mask: Schema.optionalKey(MaskSchema),
    range: Schema.optionalKey(ColorRangeSchema),
    ...newStep,
  },
  patchLayer: {
    id: Schema.String,
    patch: Schema.Struct({
      name: Schema.optionalKey(Text),
      visible: Schema.optionalKey(Schema.Boolean),
      opacity: Schema.optionalKey(Schema.Finite),
      mask: Schema.optionalKey(MaskSchema),
      /** Only these colors, or with null all of them again. */
      range: Schema.optionalKey(Schema.NullOr(ColorRangeSchema)),
      /** A picture that other edits name already, or with null none. */
      picture: Schema.optionalKey(Schema.NullOr(PictureIdSchema)),
    }),
  },
  /**
   * Change where an overlay works, and keep what it does. The global one covers
   * the whole photo, so what it does goes into a new one after it, known by the
   * id in `to`. "range" is for some colors of the whole photo.
   */
  placeLayer: {
    id: Schema.String,
    area: Schema.Literals(PlaceKinds),
    to: Schema.optionalKey(Text),
  },
  /**
   * Add a split, whose branches start from the same picture and are blended
   * again. They are empty at first, and known by the ids given here.
   */
  addSplit: {
    blend: Schema.optionalKey(BlendModeSchema),
    branches: Schema.optionalKey(
      Schema.Array(Text).check(
        Schema.isMinLength(FewestBranches),
        Schema.isUnique(),
      ),
    ),
    ...newStep,
  },
  patchSplit: {
    id: Schema.String,
    patch: Schema.Struct({
      name: Schema.optionalKey(Text),
      visible: Schema.optionalKey(Schema.Boolean),
      opacity: Schema.optionalKey(Schema.Finite),
      blend: Schema.optionalKey(BlendModeSchema),
    }),
  },
  /** Remove a split, and keep the steps of one branch in its place. */
  joinSplit: { id: Schema.String, branch: Schema.String },
  addBranch: { split: Schema.String, id: Schema.optionalKey(Text) },
  /** Remove a branch with all that is in it. A split keeps at least two. */
  removeBranch: { id: Schema.String },
  /** Remove an overlay, or a split with all that is in it. */
  removeStep: { id: Schema.String },
  /** Put a step after another, or first in a branch. The global one stays. */
  moveStep: { id: Schema.String, after: Schema.String },
});
export type DraftCommand = typeof DraftCommandSchema.Type;

/** The commands that make versions or say something of them, one at a time. */
export const HistoryCommandSchema = Schema.TaggedUnion({
  showVersion: { version: Schema.String },
  fork: { version: Schema.String },
  switchFork: { fork: Schema.String },
  commit: {},
  /** Keep a version in view, or no longer. */
  pin: { version: Schema.String, state: PinSchema.fields.state },
  /** Write on a version, in place of what was there. */
  note: { version: Schema.String, text: Schema.String },
  /** Call a version this, or with an empty text what changed in it. */
  title: { version: Schema.String, text: Schema.String },
});
export type HistoryCommand = typeof HistoryCommandSchema.Type;

export const EditCommandSchema = Schema.Union([
  DraftCommandSchema,
  HistoryCommandSchema,
]);
export type EditCommand = typeof EditCommandSchema.Type;

/** The command names something that is not there. */
export class NotFound extends Schema.TaggedError<NotFound>()("NotFound", {
  what: Schema.Literals([
    "step",
    "overlay",
    "split",
    "branch",
    "version",
    "fork",
    "module",
    "parameter",
  ]),
  id: Schema.String,
}) {
  override get message() {
    return `There is no ${this.what} ${JSON.stringify(this.id)}`;
  }
}

/** A number is past what its slider allows. */
export class OutOfRange extends Schema.TaggedError<OutOfRange>()("OutOfRange", {
  name: Schema.String,
  value: Schema.Finite,
  min: Schema.Finite,
  max: Schema.Finite,
}) {
  override get message() {
    return `${this.name} is ${this.value}, and goes from ${this.min} to ${this.max}`;
  }
}

/** It is there, but this cannot be done to it. */
export class NotAllowed extends Schema.TaggedError<NotAllowed>()("NotAllowed", {
  message: Schema.String,
}) {}

export const RefusalSchema = Schema.Union([NotFound, OutOfRange, NotAllowed]);
export type Refusal = typeof RefusalSchema.Type;

/** What arithmetic on fractions can be off by. */
const Rounding = 1e-9;

const checkRange = (
  name: string,
  value: number,
  { min, max }: Pick<ParamSpec, "min" | "max">,
): Refusal | null =>
  value < min - Rounding || value > max + Rounding
    ? new OutOfRange({ name, value, min, max })
    : null;

/** The first refusal of a list, which stops at it. */
function firstOf<A>(
  items: Iterable<A>,
  check: (item: A) => Refusal | null,
): Refusal | null {
  for (const item of items) {
    const refusal = check(item);
    if (refusal) return refusal;
  }
  return null;
}

const checkParam = (module: string, param: string): Refusal | null => {
  const plugin = findPlugin(module);
  if (!plugin) return new NotFound({ what: "module", id: module });
  // Not what every object has, such as `constructor`.
  return Object.hasOwn(plugin.params, param)
    ? null
    : new NotFound({ what: "parameter", id: `${module}.${param}` });
};

const checkModules = (modules: ModuleSettings): Refusal | null =>
  firstOf(Object.entries(modules), ([id, params]) => {
    const plugin = findPlugin(id);
    if (!plugin) return new NotFound({ what: "module", id });
    return firstOf(Object.entries(params), ([param, value]) => {
      const name = `${id}.${param}`;
      // Not what every object has, such as `constructor`.
      if (!Object.hasOwn(plugin.params, param)) {
        return new NotFound({ what: "parameter", id: name });
      }
      const spec = plugin.params[param]!;
      // There is no such thing as half a quarter turn.
      return plugin.kind === "frame" && spec.step === 1 && value % 1 !== 0
        ? new NotAllowed({ message: `${name} must be a whole number` })
        : checkRange(name, value, spec);
    });
  });

const checkId = (
  what: NotFound["what"],
  items: ReadonlyArray<{ readonly id: string }>,
  id: string,
): Refusal | null =>
  items.some((item) => item.id === id) ? null : new NotFound({ what, id });

/** Ids for something new: none of them may be taken. */
const checkNew = (
  { draft }: PhotoEdits,
  ids: ReadonlyArray<string | undefined>,
): Refusal | null => {
  const taken = placesIn(draft);
  return firstOf(ids, (id) =>
    id !== undefined &&
    (taken.includes(id) || ids.indexOf(id) !== ids.lastIndexOf(id))
      ? new NotAllowed({ message: `The id ${JSON.stringify(id)} is taken` })
      : null,
  );
};

const checkPlace = (
  { draft }: PhotoEdits,
  after: string | undefined,
): Refusal | null =>
  after === undefined || placesIn(draft).includes(after)
    ? null
    : new NotFound({ what: "step", id: after });

const checkOpacity = (opacity: number | undefined): Refusal | null =>
  opacity === undefined
    ? null
    : checkRange("opacity", opacity, { min: 0, max: 1 });

const checkColors = (range: ColorRange | null | undefined): Refusal | null => {
  if (!range) return null;
  const { inverted: _, ...numbers } = range;
  const { saturationLow, saturationHigh, brightnessLow, brightnessHigh } =
    range;
  const isBackwards =
    saturationLow > saturationHigh || brightnessLow > brightnessHigh;
  return (
    firstOf(Object.entries(numbers), ([name, value]) =>
      checkRange(`range.${name}`, value, { min: 0, max: 1 }),
    ) ??
    (isBackwards
      ? new NotAllowed({ message: "The range ends before it starts" })
      : null)
  );
};

const nothingAgainst = (): Refusal | null => null;

const refuseIf = (isRefused: boolean, message: string): Refusal | null =>
  isRefused ? new NotAllowed({ message }) : null;

const checkName = (
  draft: Graph,
  id: string,
  name: string | undefined,
): Refusal | null =>
  refuseIf(
    stepsIn(draft).some((step) => step.name === name && step.id !== id),
    `There already is a ${name}`,
  );

/** The part of a photo that a module is, if the photo has only one of it. */
function partOf(module: string): "crop" | "lens" | undefined {
  if (module === crop.id) return "crop";
  return module === lens.id ? "lens" : undefined;
}

/** Without a setting that is not a default, there is no step for it. */
function setInPart(
  edits: PhotoEdits,
  part: "crop" | "lens",
  patch: Readonly<Record<string, number>>,
  stamp: Stamp,
): PhotoEdits {
  const params = part === "crop" ? crop.params : lens.params;
  const settings = Object.fromEntries(
    Object.entries({ ...partIn(edits.draft, part), ...patch }).filter(
      ([param, value]) => value !== params[param]?.default,
    ),
  );
  const isSet = Object.keys(settings).length > 0;
  return setPart(edits, part, isSet ? settings : undefined, stamp);
}

/** What is known of a command: what speaks against it, and what it does. */
interface Rule<C> {
  readonly refuse: (edits: PhotoEdits, command: C) => Refusal | null;
  readonly perform: (edits: PhotoEdits, command: C, stamp: Stamp) => PhotoEdits;
}

type Tag = EditCommand["_tag"];
/** The command with a tag. Types follow it from its tag to its rule. */
type CommandOf<T extends Tag> = {
  readonly [K in T]: { readonly _tag: K } & Extract<
    EditCommand,
    { readonly _tag: K }
  >;
}[T];
type Rules = { readonly [T in Tag]: Rule<CommandOf<T>> };

const checkPeople = ({ modules, mask, opacity, range }: PeopleEdit) =>
  checkModules(modules) ??
  refuseIf(mask.kind !== "people", "What a preset does to people needs them") ??
  checkOpacity(opacity) ??
  checkColors(range);

const checkPreset = (draft: Graph): Refusal | null =>
  refuseIf(!presetStepOf(draft), "The photo has no preset");

const splitsIn = (draft: Graph) => stepsIn(draft).filter(isSplit);

/** Every command there is, one entry each. */
const rules: Rules = {
  adjust: {
    refuse: ({ draft }, { layer, module, param, value }) => {
      const part = partOf(module);
      return (
        checkId("overlay", layersIn(draft), layer) ??
        checkModules({ [module]: { [param]: value } }) ??
        refuseIf(
          part !== undefined &&
            layer !== GlobalLayerId &&
            layer !== holderOf(draft, part)?.id,
          `${module} is for the whole photo: use the overlay "${GlobalLayerId}"`,
        )
      );
    },
    perform: (edits, { layer, module, param, value }, stamp) => {
      const part = partOf(module);
      return part === undefined
        ? setParam(edits, layer, module, param, value)
        : setInPart(edits, part, { [param]: value }, stamp);
    },
  },
  namePoint: {
    refuse: ({ draft }, { layer, module, param }) =>
      checkId("overlay", layersIn(draft), layer) ?? checkParam(module, param),
    perform: (edits, { layer, name, ...point }) =>
      namePoint(edits, layer, { ...point, name: name.trim() }),
  },
  crop: {
    refuse: (_, { patch }) => checkModules({ [crop.id]: patch }),
    perform: (edits, { patch }, stamp) =>
      setInPart(edits, "crop", patch, stamp),
  },
  heal: {
    refuse: nothingAgainst,
    perform: (edits, { spots }, stamp) =>
      setPart(edits, "heal", spots.length > 0 ? spots : undefined, stamp),
  },
  reshape: {
    refuse: nothingAgainst,
    perform: (edits, { strokes }, stamp) =>
      setPart(
        edits,
        "reshape",
        strokes.length > 0 ? strokes : undefined,
        stamp,
      ),
  },
  fillLayer: {
    refuse: ({ draft }, { layer, filling }) => {
      const found = layersIn(draft).find(({ id }) => id === layer);
      return (
        checkId("overlay", layersIn(draft), layer) ??
        refuseIf(
          filling !== null && found?.mask.kind !== "brush",
          "Only what is painted can be filled",
        ) ??
        refuseIf(
          found !== undefined && hasOtherPicture(found),
          "This overlay draws with another picture",
        ) ??
        (filling && checkModules({ [aiFill.id]: filling.area }))
      );
    },
    perform: (edits, { layer, filling }) => fillLayer(edits, layer, filling),
  },
  applyModules: {
    refuse: ({ draft }, { layer, modules }) =>
      checkId("overlay", layersIn(draft), layer) ?? checkModules(modules),
    perform: (edits, { layer, modules }) => setModules(edits, layer, modules),
  },
  applyPreset: {
    refuse: (edits, { id, modules, people = [] }) =>
      checkModules(modules) ??
      firstOf(people, checkPeople) ??
      (presetStepOf(edits.draft) ? null : checkNew(edits, [id])),
    perform: (edits, { id, preset, name, modules, people }, stamp) =>
      givePreset(
        edits,
        { id: preset, name, modules, people },
        id ?? stamp.id(),
      ),
  },
  setPresetStrength: {
    refuse: ({ draft }, { strength }) =>
      checkPreset(draft) ?? checkOpacity(strength),
    perform: (edits, { strength }) => {
      const step = presetStepOf(edits.draft);
      return step ? patchLayer(edits, step.id, { opacity: strength }) : edits;
    },
  },
  removePreset: {
    refuse: ({ draft }) => checkPreset(draft),
    perform: (edits) => takePreset(edits),
  },
  addLayer: {
    refuse: (edits, { kind, id, mask, range, after }) =>
      refuseIf(
        mask !== undefined && mask.kind !== maskKindOf(kind),
        `The mask is ${mask?.kind}, but the overlay is ${kind}`,
      ) ??
      checkNew(edits, [id]) ??
      checkPlace(edits, after) ??
      checkColors(range),
    perform: (edits, command, stamp) =>
      addLayer(edits, command.kind, stamp, command),
  },
  patchLayer: {
    refuse: ({ draft }, { id, patch }) =>
      checkId("overlay", layersIn(draft), id) ??
      refuseIf(
        id === GlobalLayerId && Boolean(patch.mask ?? patch.range),
        "The global overlay covers the whole photo",
      ) ??
      checkName(draft, id, patch.name) ??
      checkOpacity(patch.opacity) ??
      checkColors(patch.range),
    perform: (edits, { id, patch }) => patchLayer(edits, id, patch),
  },
  placeLayer: {
    refuse: (edits, { id, to }) => {
      const layers = layersIn(edits.draft);
      const layer = layers.find((one) => one.id === id);
      return (
        checkId("overlay", layers, id) ??
        refuseIf(
          layer !== undefined && !hasArea(layer),
          "What this step does is for the whole photo",
        ) ??
        checkNew(edits, [to])
      );
    },
    perform: (edits, { id, area, to }, stamp) =>
      placeLayer(edits, id, area, to ?? stamp.id()),
  },
  addSplit: {
    refuse: (edits, { id, branches = [], after }) =>
      checkNew(edits, [id, ...branches]) ?? checkPlace(edits, after),
    perform: (edits, command, stamp) => addSplit(edits, stamp, command),
  },
  patchSplit: {
    refuse: ({ draft }, { id, patch }) =>
      checkId("split", splitsIn(draft), id) ??
      checkOpacity(patch.opacity) ??
      checkName(draft, id, patch.name),
    perform: (edits, { id, patch }) => patchSplit(edits, id, patch),
  },
  joinSplit: {
    refuse: ({ draft }, { id, branch }) => {
      const splits = splitsIn(draft);
      const branches = splits.find((split) => split.id === id)?.branches ?? [];
      return (
        checkId("split", splits, id) ?? checkId("branch", branches, branch)
      );
    },
    perform: (edits, { id, branch }) => joinSplit(edits, id, branch),
  },
  addBranch: {
    refuse: (edits, { split, id }) =>
      checkId("split", splitsIn(edits.draft), split) ?? checkNew(edits, [id]),
    perform: (edits, { split, id }, stamp) =>
      addBranch(edits, split, id ?? stamp.id()),
  },
  removeBranch: {
    refuse: ({ draft }, { id }) => {
      const split = splitOf(draft, id);
      if (!split) return new NotFound({ what: "branch", id });
      return refuseIf(
        split.branches.length <= FewestBranches,
        `A split has at least ${FewestBranches} branches: join or remove ${JSON.stringify(split.id)}`,
      );
    },
    perform: (edits, { id }) => removeBranch(edits, id),
  },
  removeStep: {
    refuse: ({ draft }, { id }) =>
      refuseIf(id === GlobalLayerId, "The global overlay cannot be removed") ??
      checkId("step", stepsIn(draft), id),
    perform: (edits, { id }) => removeStep(edits, id),
  },
  moveStep: {
    refuse: (edits, { id, after }) => {
      const steps = stepsIn(edits.draft);
      const moved = steps.filter((step) => step.id === id);
      return (
        refuseIf(id === GlobalLayerId, "The global overlay stays first") ??
        checkId("step", steps, id) ??
        checkPlace(edits, after) ??
        refuseIf(placesIn(moved).includes(after), "A step cannot follow itself")
      );
    },
    perform: (edits, { id, after }) => moveStep(edits, id, after),
  },
  showVersion: {
    refuse: ({ versions }, { version }) =>
      checkId("version", versions, version),
    perform: (edits, { version }, stamp) => showVersion(edits, version, stamp),
  },
  fork: {
    refuse: ({ versions }, { version }) =>
      checkId("version", versions, version),
    perform: (edits, { version }, stamp) => forkFrom(edits, version, stamp),
  },
  switchFork: {
    refuse: ({ forks }, { fork }) => checkId("fork", forks, fork),
    perform: (edits, { fork }, stamp) => switchFork(edits, fork, stamp),
  },
  commit: {
    refuse: nothingAgainst,
    perform: (edits, _, stamp) => commit(edits, stamp),
  },
  pin: {
    refuse: ({ versions }, { version }) =>
      checkId("version", versions, version),
    perform: (edits, { version, state }, stamp) =>
      pinVersion(edits, version, state, stamp),
  },
  note: {
    refuse: ({ versions }, { version }) =>
      checkId("version", versions, version),
    perform: (edits, { version, text }, stamp) =>
      writeNote(edits, version, text, stamp),
  },
  title: {
    refuse: ({ versions }, { version }) =>
      checkId("version", versions, version),
    perform: (edits, { version, text }, stamp) =>
      writeTitle(edits, version, text, stamp),
  },
};

/** The edits after a command, or why it was refused. */
export function run<T extends Tag>(
  edits: PhotoEdits,
  command: CommandOf<T>,
  stamp: Stamp,
): Result.Result<PhotoEdits, Refusal> {
  const rule: Rule<CommandOf<T>> = rules[command._tag];
  const refusal = rule.refuse(edits, command);
  return refusal
    ? Result.fail(refusal)
    : Result.succeed(rule.perform(edits, command, stamp));
}

/** Which command of a list was refused, and why. */
export interface BatchRefusal {
  readonly index: number;
  readonly refusal: Refusal;
}

export interface BatchOptions {
  /** Names the version. By default it is named after what changed. */
  readonly label?: string;
  readonly author?: Author;
  /** Which step each command is for, of the steps that are there by then. */
  readonly onSteps?: (graph: Graph, command: DraftCommand) => DraftCommand;
}

/**
 * Run commands as one version, or none of them. What was in the draft becomes a
 * version of its own first, so that this one can be undone alone.
 */
export function runAll(
  edits: PhotoEdits,
  commands: readonly DraftCommand[],
  { label, author, onSteps = (_, command) => command }: BatchOptions,
  stamp: Stamp,
): Result.Result<PhotoEdits, BatchRefusal> {
  let after = edits;
  for (const [index, command] of commands.entries()) {
    const result = run(after, onSteps(after.draft, command), stamp);
    if (Result.isFailure(result)) {
      return Result.fail({ index, refusal: result.failure });
    }
    after = result.success;
  }
  const name = label ?? describeChange(edits.draft, after.draft);
  return Result.succeed(replaceDraft(edits, after.draft, name, stamp, author));
}
