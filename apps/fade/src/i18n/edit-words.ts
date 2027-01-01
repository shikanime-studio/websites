import type { Graph } from "../lib/edits/edit-graph";
import type { Change, PhotoEdits, Version } from "../lib/edits/edits";
import type { MessageKey, Say } from "./messages";
import {
  changesBetween,
  describeChange,
  everyChange,
  isMoved,
  MostNamed,
  nameWith,
} from "../lib/edits/edits";
import { titleOn } from "../lib/edits/marks";
import { findPlugin, plugins } from "../lib/plugins/plugins";
import { builtinPresets } from "../lib/presets/presets";
import { BodyToneLabel } from "../lib/retouch/body-tone";
import { MatchLabels } from "../lib/shoot/match";
import { useAmount } from "./amounts";
import { useWords } from "./messages";
import { moduleWords } from "./module-words";

/**
 * Steps, forks and versions are saved with English names, some of which people
 * and assistants chose. Those that Fade gave are said in the language of the
 * reader; the others stay as they are.
 */

const NumberedFork = /^Fork (\d+)$/;
const NumberedRelease = /^Release (\d+)$/;
const NumberedStep = /^([A-Z][a-z]+) (\d+)$/;
const StepKeys: ReadonlyMap<string, `step.${string}` & MessageKey> = new Map([
  ["Linear", "step.linear"],
  ["Radial", "step.radial"],
  ["Brush", "step.brush"],
  ["People", "step.people"],
  ["Skin", "step.skin"],
  ["Eyes", "step.eyes"],
  ["Teeth", "step.teeth"],
  ["Undereyes", "step.undereyes"],
  ["Lips", "step.lips"],
  ["Blush", "step.blush"],
  ["Eyeshadow", "step.eyeshadow"],
  ["Brows", "step.brows"],
  ["Haircolor", "step.haircolor"],
  ["Clothescolor", "step.clothescolor"],
  ["Eyecolor", "step.eyecolor"],
  ["Eyeliner", "step.eyeliner"],
  ["Contour", "step.contour"],
  ["Neck", "step.neck"],
  ["Hands", "step.hands"],
  ["Nails", "step.nails"],
  ["Redeyes", "step.redeyes"],
  ["Creases", "step.creases"],
  ["Backdropcreases", "step.backdropcreases"],
  ["Faceshape", "step.faceshape"],
  ["Bodyshape", "step.bodyshape"],
  ["Backdrop", "step.backdrop"],
  ["Blur", "step.blur"],
  ["Wigshine", "step.wigshine"],
  ["Flyaways", "step.flyaways"],
  ["Hairline", "step.hairline"],
  ["Relight", "step.relight"],
  ["Aifill", "step.aifill"],
  ["Range", "step.range"],
  ["Split", "step.split"],
  ["Whole", "step.whole"],
] as const);

/** What steps are named after: what was moved, as its own words say it. */
const ToolNames: ReadonlyMap<string, (t: Say) => string> = new Map([
  ...plugins.flatMap((plugin) => [
    ...Object.entries(plugin.params).map(
      ([param, { label }]) =>
        [label, (t: Say) => moduleWords(t).param(plugin, param)] as const,
    ),
    ...(plugin.controls ?? []).map(
      (control) =>
        [control.label, (t: Say) => moduleWords(t).control(control)] as const,
    ),
  ]),
  ...plugins.map(
    (plugin) =>
      [plugin.label, (t: Say) => moduleWords(t).label(plugin)] as const,
  ),
  ...builtinPresets.map(
    ({ id, name }) => [name, (t: Say) => t(`preset.${id}`)] as const,
  ),
  ["Heal", (t: Say) => t("change.heal")] as const,
  ["Shape", (t: Say) => t("change.reshape")] as const,
  [MatchLabels.whole, (t: Say) => t("match")] as const,
  [MatchLabels.backdrop, (t: Say) => t("match.step")] as const,
  [BodyToneLabel, (t: Say) => t("bodyTone")] as const,
]);
const Numbered = /^(.+?)( \d+)?$/;

function stepName(t: Say, name: string): string {
  if (name === "Global") return t("step.global");
  const [, kind = "", number = ""] = NumberedStep.exec(name) ?? [];
  const key = StepKeys.get(kind);
  if (key) return t(key, { number });
  // A name can end with a number of its own, such as that of a tone.
  const whole = ToolNames.get(name);
  if (whole) return whole(t);
  const [, tool = "", count = ""] = Numbered.exec(name) ?? [];
  const say = ToolNames.get(tool);
  return say ? `${say(t)}${count}` : name;
}

function forkName(t: Say, name: string): string {
  if (name === "Main") return t("version.main");
  const [, number] = NumberedFork.exec(name) ?? [];
  return number ? t("version.forkNumber", { number }) : name;
}

type Amount = (value: number) => string;

const ofStep = (
  change: { kind: "add" | "hide" | "remove" | "show"; name: string },
  t: Say,
) => t(`change.${change.kind}`, { name: stepName(t, change.name) });

const alone = (
  change: {
    kind:
      | "addBranch"
      | "heal"
      | "mask"
      | "opacity"
      | "picture"
      | "range"
      | "removeBranch"
      | "reshape";
  },
  t: Say,
) => t(`change.${change.kind}`);

function settingName(t: Say, module: string, param: string): string {
  const plugin = findPlugin(module);
  return plugin ? moduleWords(t).param(plugin, param) : param;
}

const changeName = nameWith<[t: Say, amount: Amount]>({
  param: ({ module, param, value, name }, t, amount) =>
    t("change.param", {
      setting: name ?? settingName(t, module, param),
      value: amount(value),
    }),
  module: ({ module }, t) => {
    const plugin = findPlugin(module);
    return plugin ? moduleWords(t).label(plugin) : module;
  },
  blend: (change, t) => {
    const blend = t(`blend.${change.blend}`).toLowerCase();
    return t("change.blend", { blend });
  },
  rename: ({ old, name }, t) =>
    t("change.rename", { old: stepName(t, old), name: stepName(t, name) }),
  add: ofStep,
  remove: ofStep,
  show: ofStep,
  hide: ofStep,
  opacity: alone,
  addBranch: alone,
  removeBranch: alone,
  mask: alone,
  range: alone,
  picture: alone,
  heal: alone,
  reshape: alone,
});

/** What is saved for versions that were not made by hand, and their words. */
const NamedOnPurpose: ReadonlyMap<string, MessageKey> = new Map([
  ["Paste edits", "copy.pasteEdits"],
  [MatchLabels.whole, "match"],
  [MatchLabels.backdrop, "match.step"],
  [BodyToneLabel, "bodyTone"],
]);

/** One thing that changed, and the number that it was set to, if any. */
export interface SaidChange {
  /** The step that it is in, unless it is for the whole photo. */
  readonly step?: string;
  readonly text: string;
  readonly value?: string;
}

type Named = Pick<PhotoEdits, "versions" | "titles">;

/** The steps as they were before a version, unless it is the first. */
const stackBefore = (
  { versions }: Named,
  { parent }: Version,
): Graph | undefined => versions.find(({ id }) => id === parent)?.stack;

/** A change, with the step that it is in. */
function changeInStep(t: Say, amount: Amount, change: Change): string {
  const name = changeName(change, t, amount);
  return "in" in change && change.in !== undefined
    ? t("change.at", { step: stepName(t, change.in), change: name })
    : name;
}

/** The same, with its step and its number apart, to stand in columns. */
function saidChange(t: Say, amount: Amount, change: Change): SaidChange {
  const place =
    "in" in change && change.in !== undefined
      ? { step: stepName(t, change.in) }
      : {};
  if (change.kind !== "param") {
    return { ...place, text: changeName(change, t, amount) };
  }
  const { module, param, value, name } = change;
  return {
    ...place,
    text: name ?? settingName(t, module, param),
    value: amount(value),
  };
}

/** What Fade calls a version, which follows from what changed in it. */
function automaticName(
  t: Say,
  amount: Amount,
  edits: Named,
  version: Version,
): string {
  const { label, parent, stack } = version;
  if (parent === null && label === "Original") return t("version.original");
  const before = stackBefore(edits, version);
  if (!before || label !== describeChange(before, stack)) {
    const [, number] = NumberedRelease.exec(label) ?? [];
    if (number) return t("release.number", { number });
    const name = NamedOnPurpose.get(label);
    return name ? t(name) : label;
  }
  const changes = changesBetween(before, stack);
  if (changes.length > MostNamed) {
    return t("change.many", { count: changes.length });
  }
  const [first, second] = changes.map((change) =>
    changeInStep(t, amount, change),
  );
  if (first === undefined) {
    return t(isMoved(before, stack) ? "change.moved" : "change.none");
  }
  return second === undefined ? first : t("change.both", { first, second });
}

/** What someone called a version, or else what Fade calls it. */
const versionName = (
  t: Say,
  amount: Amount,
  edits: Named,
  version: Version,
): string =>
  titleOn(edits, version.id) || automaticName(t, amount, edits, version);

/** Whether the name of a version has all that changed in it. */
const saysAll = (
  edits: Named,
  { id, label, stack }: Version,
  before: Graph,
): boolean =>
  titleOn(edits, id) === "" &&
  label === describeChange(before, stack) &&
  everyChange(before, stack).length <= MostNamed &&
  // A new step can do more than its name says.
  everyChange(before, stack).length === changesBetween(before, stack).length;

/** Each thing that changed in a version, unless its name says it already. */
function changesIn(
  t: Say,
  amount: Amount,
  edits: Named,
  version: Version,
): readonly SaidChange[] {
  const before = stackBefore(edits, version);
  if (!before || saysAll(edits, version, before)) return [];
  const changes = everyChange(before, version.stack);
  if (changes.length === 0) {
    return isMoved(before, version.stack) ? [{ text: t("change.moved") }] : [];
  }
  return changes.map((change) => saidChange(t, amount, change));
}

/** How steps, forks and versions are called, to the reader. */
export function useEditWords() {
  const t = useWords();
  const amount = useAmount();
  return {
    step: (name: string) => stepName(t, name),
    fork: (name: string) => forkName(t, name),
    version: (edits: Named, version: Version) =>
      versionName(t, amount, edits, version),
    changes: (edits: Named, version: Version) =>
      changesIn(t, amount, edits, version),
  };
}
