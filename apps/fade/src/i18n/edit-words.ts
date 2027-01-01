import type { PhotoEdits, Version } from "../lib/edits/edits";
import type { MessageKey, Say } from "./messages";
import {
  changesBetween,
  describeChange,
  isMoved,
  MostNamed,
  nameWith,
} from "../lib/edits/edits";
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

const changeName = nameWith<[t: Say, amount: Amount]>({
  param: ({ module, param, value }, t, amount) => {
    const plugin = findPlugin(module);
    const setting = plugin ? moduleWords(t).param(plugin, param) : param;
    return t("change.param", { setting, value: amount(value) });
  },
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

/** What a version is called, which follows from what changed in it. */
function versionName(
  t: Say,
  amount: (value: number) => string,
  { versions }: Pick<PhotoEdits, "versions">,
  { label, parent, stack }: Version,
): string {
  if (parent === null && label === "Original") return t("version.original");
  const before = versions.find(({ id }) => id === parent)?.stack;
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
  const [first, second] = changes.map((change) => {
    const name = changeName(change, t, amount);
    return "in" in change && change.in !== undefined
      ? t("change.at", { step: stepName(t, change.in), change: name })
      : name;
  });
  if (first === undefined) {
    return t(isMoved(before, stack) ? "change.moved" : "change.none");
  }
  return second === undefined ? first : t("change.both", { first, second });
}

/** How steps, forks and versions are called, to the reader. */
export function useEditWords() {
  const t = useWords();
  const amount = useAmount();
  return {
    step: (name: string) => stepName(t, name),
    fork: (name: string) => forkName(t, name),
    version: (edits: Pick<PhotoEdits, "versions">, version: Version) =>
      versionName(t, amount, edits, version),
  };
}
