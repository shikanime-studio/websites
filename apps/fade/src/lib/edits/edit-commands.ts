import type { ColorRange, ModuleSettings, ParamSpec } from "@shikanime-studio/images";
import type { Author, PhotoEdits, Stamp } from "./edits";
import {
  BlendModeSchema,
  ColorRangeSchema,
  crop,
  MaskSchema,
  ModuleSettingsSchema,
  SpotSchema,
} from "@shikanime-studio/images";
import { Result, Schema } from "effect";
import { findPlugin } from "../plugins/plugins";
import {
  FewestBranches,
  isSplit,
  layersIn,
  placesIn,
  stepsIn,
} from "./edit-graph";
import {
  addBranch,
  addLayer,
  addSplit,
  commit,
  describeChange,
  forkFrom,
  GlobalLayerId,
  joinSplit,
  moveStep,
  NewLayerKinds,
  patchLayer,
  patchSplit,
  removeBranch,
  removeStep,
  replaceDraft,
  setModules,
  setParam,
  setSpots,
  showVersion,
  splitOf,
  switchFork,
} from "./edits";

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
  /** A photo has one crop, so this names no overlay. */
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
   * Give an overlay these settings in place of its own. The crop is left as it
   * is, and so is the lens unless the overlay is the global one.
   */
  applyModules: { layer: Schema.String, modules: ModuleSettingsSchema },
  /**
   * A mask must be of the same kind. An overlay of the kind "range" is for
   * colors of the whole photo, and any other can have a range too.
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
      visible: Schema.optionalKey(Schema.Boolean),
      opacity: Schema.optionalKey(Schema.Finite),
      mask: Schema.optionalKey(MaskSchema),
      /** Only these colors, or with null all of them again. */
      range: Schema.optionalKey(Schema.NullOr(ColorRangeSchema)),
    }),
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

/** The commands that make or change versions, one at a time. */
export const HistoryCommandSchema = Schema.TaggedUnion({
  showVersion: { version: Schema.String },
  fork: { version: Schema.String },
  switchFork: { fork: Schema.String },
  commit: {},
});
export type HistoryCommand = typeof HistoryCommandSchema.Type;

export const EditCommandSchema = Schema.Union([
  DraftCommandSchema,
  HistoryCommandSchema,
]);
export type EditCommand = typeof EditCommandSchema.Type;

/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */

/** The command names something that is not there. */
export class NotFound extends Schema.TaggedError<NotFound>()("NotFound", {
  what: Schema.Literals(["step", "overlay", "split", "branch", "version", "fork", "module", "parameter"]),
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

/* eslint-enable unicorn/throw-new-error */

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
    id !== undefined && (taken.includes(id) || ids.indexOf(id) !== ids.lastIndexOf(id))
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
  const { saturationLow, saturationHigh, brightnessLow, brightnessHigh } = range;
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

const globalIsFixed = (id: string, message: string): Refusal | null =>
  id === GlobalLayerId ? new NotAllowed({ message }) : null;

/** Why a command cannot be run on these edits, if it cannot. */
function refusalOf(edits: PhotoEdits, command: EditCommand): Refusal | null {
  const { draft, versions, forks } = edits;
  const steps = stepsIn(draft);
  const layers = layersIn(draft);
  const splits = steps.filter(isSplit);
  switch (command._tag) {
    case "adjust": {
      const { layer, module, param, value } = command;
      const refusal =
        checkId("overlay", layers, layer) ??
        checkModules({ [module]: { [param]: value } });
      if (refusal) return refusal;
      const kind = findPlugin(module)?.kind;
      const isWhole = kind === "frame" || kind === "lens";
      return isWhole && layer !== GlobalLayerId
        ? new NotAllowed({
            message: `${module} is for the whole photo: use the overlay "${GlobalLayerId}"`,
          })
        : null;
    }
    case "crop":
      return checkModules({ [crop.id]: command.patch });
    case "heal":
      return null;
    case "applyModules":
      return (
        checkId("overlay", layers, command.layer) ??
        checkModules(command.modules)
      );
    case "addLayer": {
      const { kind, id, mask, range, after } = command;
      if (mask && mask.kind !== (kind === "range" ? "all" : kind)) {
        return new NotAllowed({
          message: `The mask is ${mask.kind}, but the overlay is ${kind}`,
        });
      }
      return (
        checkNew(edits, [id]) ?? checkPlace(edits, after) ?? checkColors(range)
      );
    }
    case "patchLayer": {
      const { id, patch } = command;
      return (
        checkId("overlay", layers, id) ??
        (patch.mask || patch.range
          ? globalIsFixed(id, "The global overlay covers the whole photo")
          : null) ??
        checkOpacity(patch.opacity) ??
        checkColors(patch.range)
      );
    }
    case "addSplit": {
      const { id, branches = [], after } = command;
      return checkNew(edits, [id, ...branches]) ?? checkPlace(edits, after);
    }
    case "patchSplit": {
      const { id, patch } = command;
      const isTaken = steps.some(
        (step) => step.name === patch.name && step.id !== id,
      );
      return (
        checkId("split", splits, id) ??
        checkOpacity(patch.opacity) ??
        (isTaken
          ? new NotAllowed({ message: `There already is a ${patch.name}` })
          : null)
      );
    }
    case "joinSplit": {
      const { id, branch } = command;
      const split = splits.find((candidate) => candidate.id === id);
      return split
        ? checkId("branch", split.branches, branch)
        : new NotFound({ what: "split", id });
    }
    case "addBranch":
      return (
        checkId("split", splits, command.split) ?? checkNew(edits, [command.id])
      );
    case "removeBranch": {
      const { id } = command;
      const split = splitOf(draft, id);
      if (!split) return new NotFound({ what: "branch", id });
      return split.branches.length > FewestBranches
        ? null
        : new NotAllowed({
            message: `A split has at least ${FewestBranches} branches: join or remove ${JSON.stringify(split.id)}`,
          });
    }
    case "removeStep":
      return (
        globalIsFixed(command.id, "The global overlay cannot be removed") ??
        checkId("step", steps, command.id)
      );
    case "moveStep": {
      const { id, after } = command;
      const refusal =
        globalIsFixed(id, "The global overlay stays first") ??
        checkId("step", steps, id) ??
        checkPlace(edits, after);
      if (refusal) return refusal;
      const moved = steps.filter((step) => step.id === id);
      return placesIn(moved).includes(after)
        ? new NotAllowed({ message: "A step cannot follow itself" })
        : null;
    }
    case "showVersion":
    case "fork":
      return checkId("version", versions, command.version);
    case "switchFork":
      return checkId("fork", forks, command.fork);
    case "commit":
      return null;
  }
}

/** Do what a command says, once nothing speaks against it. */
function perform(
  edits: PhotoEdits,
  command: EditCommand,
  stamp: Stamp,
): PhotoEdits {
  switch (command._tag) {
    case "adjust": {
      const { layer, module, param, value } = command;
      return setParam(edits, layer, module, param, value);
    }
    case "crop":
      return Object.entries(command.patch).reduce(
        (all, [param, value]) =>
          setParam(all, GlobalLayerId, crop.id, param, value),
        edits,
      );
    case "heal":
      return setSpots(edits, command.spots);
    case "applyModules":
      return setModules(edits, command.layer, command.modules);
    case "addLayer":
      return addLayer(edits, command.kind, stamp, command);
    case "patchLayer":
      return patchLayer(edits, command.id, command.patch);
    case "addSplit":
      return addSplit(edits, stamp, command);
    case "patchSplit":
      return patchSplit(edits, command.id, command.patch);
    case "joinSplit":
      return joinSplit(edits, command.id, command.branch);
    case "addBranch":
      return addBranch(edits, command.split, command.id ?? stamp.id());
    case "removeBranch":
      return removeBranch(edits, command.id);
    case "removeStep":
      return removeStep(edits, command.id);
    case "moveStep":
      return moveStep(edits, command.id, command.after);
    case "showVersion":
      return showVersion(edits, command.version, stamp);
    case "fork":
      return forkFrom(edits, command.version, stamp);
    case "switchFork":
      return switchFork(edits, command.fork, stamp);
    case "commit":
      return commit(edits, stamp);
  }
}

/** The edits after a command, or why it was refused. */
export function run(
  edits: PhotoEdits,
  command: EditCommand,
  stamp: Stamp,
): Result.Result<PhotoEdits, Refusal> {
  const refusal = refusalOf(edits, command);
  return refusal
    ? Result.fail(refusal)
    : Result.succeed(perform(edits, command, stamp));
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
}

/**
 * Run commands as one version, or none of them. What was in the draft becomes a
 * version of its own first, so that this one can be undone alone.
 */
export function runAll(
  edits: PhotoEdits,
  commands: readonly DraftCommand[],
  { label, author }: BatchOptions,
  stamp: Stamp,
): Result.Result<PhotoEdits, BatchRefusal> {
  let after = edits;
  for (const [index, command] of commands.entries()) {
    const result = run(after, command, stamp);
    if (Result.isFailure(result)) {
      return Result.fail({ index, refusal: result.failure });
    }
    after = result.success;
  }
  const name = label ?? describeChange(edits.draft, after.draft);
  return Result.succeed(replaceDraft(edits, after.draft, name, stamp, author));
}
