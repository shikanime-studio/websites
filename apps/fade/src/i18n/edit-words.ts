import type { Change, PhotoEdits, Version } from "../lib/edits/edits";
import type { Say } from "./messages";
import {
  changesBetween,
  describeChange,
  isMoved,
  MostNamed,
} from "../lib/edits/edits";
import { findPlugin } from "../lib/plugins/plugins";
import { useAmount } from "./amounts";
import { useWords } from "./messages";
import { moduleWords } from "./module-words";

/**
 * Steps, forks and versions are saved with English names, some of which people
 * and assistants chose. Those that Fade gave are said in the language of the
 * reader; the others stay as they are.
 */

const NumberedFork = /^Fork (\d+)$/;
const NumberedStep = /^(Linear|Radial|Brush|Range|Split) (\d+)$/;
const StepKeys = {
  Linear: "step.linear",
  Radial: "step.radial",
  Brush: "step.brush",
  Range: "step.range",
  Split: "step.split",
} as const;

function stepName(t: Say, name: string): string {
  if (name === "Global") return t("step.global");
  const [, kind, number] = NumberedStep.exec(name) ?? [];
  return kind ? t(StepKeys[kind as keyof typeof StepKeys], { number }) : name;
}

function forkName(t: Say, name: string): string {
  if (name === "Main") return t("version.main");
  const [, number] = NumberedFork.exec(name) ?? [];
  return number ? t("version.forkNumber", { number }) : name;
}

function changeName(
  t: Say,
  amount: (value: number) => string,
  change: Change,
): string {
  const modules = moduleWords(t);
  switch (change.kind) {
    case "param": {
      const setting = modules.param(findPlugin(change.module)!, change.param);
      return t("change.param", { setting, value: amount(change.value) });
    }
    case "module":
      return modules.label(findPlugin(change.module)!);
    case "blend": {
      const blend = t(`blend.${change.blend}`).toLowerCase();
      return t("change.blend", { blend });
    }
    case "rename":
      return t("change.rename", {
        old: stepName(t, change.old),
        name: stepName(t, change.name),
      });
    case "add":
    case "remove":
    case "show":
    case "hide":
      return t(`change.${change.kind}`, { name: stepName(t, change.name) });
    case "opacity":
    case "addBranch":
    case "removeBranch":
    case "mask":
    case "range":
    case "heal":
      return t(`change.${change.kind}`);
  }
}

/** What a version is called, which follows from what changed in it. */
function versionName(
  t: Say,
  amount: (value: number) => string,
  { versions }: PhotoEdits,
  { label, parent, stack }: Version,
): string {
  if (parent === null && label === "Original") return t("version.original");
  const before = versions.find(({ id }) => id === parent)?.stack;
  if (!before || label !== describeChange(before, stack)) {
    return label === "Paste edits" ? t("copy.pasteEdits") : label;
  }
  const changes = changesBetween(before, stack);
  if (changes.length > MostNamed) {
    return t("change.many", { count: changes.length });
  }
  const [first, second] = changes.map((change) => {
    const name = changeName(t, amount, change);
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
    version: (edits: PhotoEdits, version: Version) =>
      versionName(t, amount, edits, version),
  };
}
