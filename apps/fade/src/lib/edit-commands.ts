import type { ModuleSettings, ParamSpec } from "@shikanime-studio/images";
import type { Author, PhotoEdits, Stamp } from "./edits";
import {
  crop,
  MaskSchema,
  ModuleSettingsSchema,
  SpotSchema,
} from "@shikanime-studio/images";
import { Result, Schema } from "effect";
import {
  addLayer,
  commit,
  describeChange,
  forkFrom,
  GlobalLayerId,
  moveLayer,
  NewLayerKinds,
  patchLayer,
  removeLayer,
  replaceDraft,
  restore,
  setModules,
  setParam,
  setSpots,
  switchFork,
} from "./edits";
import { findPlugin } from "./plugins";

/**
 * Everything that can be done to the edits of a photo, as data. The interface
 * and whatever else edits photos both go through `run`, so a command says all
 * that it needs: which overlay it changes, and not "the selected one".
 *
 * What a command can hold is checked by its schema. Whether it makes sense for
 * these edits is checked by `run`, which answers with a refusal if not.
 */

const Side = Schema.optionalKey(Schema.Finite);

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
  /** Put an overlay on top, or after another. A mask must be of its kind. */
  addLayer: {
    kind: Schema.Literals(NewLayerKinds),
    id: Schema.optionalKey(Schema.String.check(Schema.isMinLength(1))),
    name: Schema.optionalKey(Schema.String.check(Schema.isMinLength(1))),
    mask: Schema.optionalKey(MaskSchema),
    after: Schema.optionalKey(Schema.String),
  },
  patchLayer: {
    id: Schema.String,
    patch: Schema.Struct({
      visible: Schema.optionalKey(Schema.Boolean),
      opacity: Schema.optionalKey(Schema.Finite),
      mask: Schema.optionalKey(MaskSchema),
    }),
  },
  removeLayer: { id: Schema.String },
  /** Put an overlay right after another. The global one stays first. */
  moveLayer: { id: Schema.String, after: Schema.String },
});
export type DraftCommand = typeof DraftCommandSchema.Type;

/** The commands that make or change versions, one at a time. */
export const HistoryCommandSchema = Schema.TaggedUnion({
  restore: { version: Schema.String },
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
  what: Schema.Literals(["overlay", "version", "fork", "module", "parameter"]),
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
  what: "overlay" | "version" | "fork",
  items: ReadonlyArray<{ readonly id: string }>,
  id: string,
): Refusal | null =>
  items.some((item) => item.id === id) ? null : new NotFound({ what, id });

/** Why a command cannot be run on these edits, if it cannot. */
function refusalOf(edits: PhotoEdits, command: EditCommand): Refusal | null {
  const { draft, versions, forks } = edits;
  switch (command._tag) {
    case "adjust": {
      const { layer, module, param, value } = command;
      const refusal =
        checkId("overlay", draft, layer) ??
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
        checkId("overlay", draft, command.layer) ??
        checkModules(command.modules)
      );
    case "addLayer": {
      const { kind, id, mask, after } = command;
      if (id !== undefined && draft.some((layer) => layer.id === id)) {
        return new NotAllowed({
          message: `There already is an overlay ${JSON.stringify(id)}`,
        });
      }
      if (mask && mask.kind !== kind) {
        return new NotAllowed({
          message: `The mask is ${mask.kind}, but the overlay is ${kind}`,
        });
      }
      return after === undefined ? null : checkId("overlay", draft, after);
    }
    case "patchLayer": {
      const { id, patch } = command;
      const missing = checkId("overlay", draft, id);
      if (missing) return missing;
      if (patch.mask && id === GlobalLayerId) {
        return new NotAllowed({
          message: "The global overlay always covers the whole photo",
        });
      }
      return patch.opacity === undefined
        ? null
        : checkRange("opacity", patch.opacity, { min: 0, max: 1 });
    }
    case "removeLayer":
      return command.id === GlobalLayerId
        ? new NotAllowed({ message: "The global overlay cannot be removed" })
        : checkId("overlay", draft, command.id);
    case "moveLayer":
      if (command.id === GlobalLayerId) {
        return new NotAllowed({
          message: "The global overlay stays at the bottom",
        });
      }
      if (command.id === command.after) {
        return new NotAllowed({ message: "An overlay cannot follow itself" });
      }
      return (
        checkId("overlay", draft, command.id) ??
        checkId("overlay", draft, command.after)
      );
    case "restore":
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
    case "removeLayer":
      return removeLayer(edits, command.id);
    case "moveLayer":
      return moveLayer(edits, command.id, command.after);
    case "restore":
      return restore(edits, command.version, stamp);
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
