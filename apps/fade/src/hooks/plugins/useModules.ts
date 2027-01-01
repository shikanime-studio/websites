import type { LucideIcon } from "lucide-react";
import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { Module, ModuleWords } from "../../lib/plugins/modules";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { getOrElse, isFailure, isInitial } from "effect/reactivity/AsyncResult";
import { Blocks } from "lucide-react";
import { isMessageKey, useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { effectsInDriveAtom } from "../../lib/drive/drive-effects-atoms";
import { isRewritten } from "../../lib/effects/own-effects";
import { toolIcon } from "../../lib/icons";
import { creditIn } from "../../lib/making/credit";
import { linkedModuleAtom } from "../../lib/market/market-atoms";
import {
  aboutIn,
  actionUpdateFor,
  presetUpdateFor,
  updateFor,
} from "../../lib/plugins/marketplace";
import { modulesAtAtom, modulesAtom } from "../../lib/plugins/module-atoms";
import { placeOf } from "../../lib/plugins/modules";
import { pluginsOffAtom, stoppedHereAtom } from "../../lib/plugins/off-atoms";
import { keymapsOffAtom } from "../../lib/shortcuts/keymap-atoms";
import { useEffectName } from "../effects/useEffectName";
import { usePresetName } from "../presets/usePresetName";

export interface ShownModule extends ModuleWords {
  readonly icon: LucideIcon;
  readonly about: string | undefined;
  /** Whose it is, where Fade doesn't come with it. */
  readonly from: string | undefined;
  readonly isOff: boolean;
  /** Why an admin stopped it on every device, if one did. */
  readonly stopped: string | undefined;
}

const PresetIcon = toolIcon("presets");
const ActionIcon = toolIcon("actions");

/** What a module is called. */
function useNameOf() {
  const t = useWords();
  const words = useModuleWords();
  const effectName = useEffectName();
  const presetName = usePresetName();
  return (module: Module): string => {
    switch (module._tag) {
      case "tool":
        return words.label(module.plugin);
      case "part":
        return module.title ? t(module.title) : module.name;
      case "preset":
        return presetName(module.preset);
      case "effect":
        return effectName(module.effect);
      case "action":
        return module.listed?.name ?? module.action.declaration.label;
      case "live":
        return module.live.declaration.label;
      case "new":
        return module.listed.name;
    }
  };
}

/** What it does, in a sentence. */
function useAboutOf(nameOf: (module: Module) => string) {
  const t = useWords();
  const words = useModuleWords();
  const language = useLanguage();
  return (module: Module): string | undefined => {
    switch (module._tag) {
      case "tool": {
        const key = `explain.${module.id}`;
        return isMessageKey(key) ? t(key) : words.hint(module.plugin);
      }
      case "part":
        return t(module.about, { name: nameOf(module) });
      case "live":
        return module.live.declaration.hint;
      default:
        return module.listed && aboutIn(module.listed, language);
    }
  };
}

/** Whose it is, and what it was made from. */
function useFromOf() {
  const t = useWords();
  const madeFrom = (source: string): string | undefined => {
    const credit = creditIn(source);
    if (!credit) return undefined;
    const { name, author } = credit;
    return author === undefined
      ? t("making.from", { name })
      : t("making.fromBy", { name, author });
  };
  return (module: Module): string | undefined => {
    if (module._tag === "tool" || module._tag === "part") return undefined;
    if (module._tag === "effect" && !module.effect.origin) {
      return madeFrom(module.effect.source) ?? t("plugins.yours");
    }
    if (module._tag === "live") return undefined;
    if (!module.listed) {
      return module.tags.includes("added") ? t("market.fromOthers") : undefined;
    }
    const isChanged = module._tag === "effect" && isRewritten(module.effect);
    const { listed } = module;
    return [
      t(isChanged ? "plugins.rewritten" : "plugins.by", {
        author: listed.author,
      }),
      ...(listed._tag === "effect" ? [madeFrom(listed.source)] : []),
    ]
      .filter((said) => said !== undefined)
      .join(" · ");
  };
}

/** Whether there is a newer one in the marketplace, or on another device. */
function useHasUpdate() {
  const { changes } = useAtomValue(effectsInDriveAtom);
  return (module: Module): boolean => {
    switch (module._tag) {
      case "action":
        return actionUpdateFor(module.action, module.listed) !== undefined;
      case "effect": {
        const { effect, listed } = module;
        const market = listed ? [listed] : [];
        return (
          changes.has(effect.key) || updateFor(effect, market) !== undefined
        );
      }
      case "preset": {
        const { preset, listed } = module;
        return presetUpdateFor(preset, listed ? [listed] : []) !== undefined;
      }
      default:
        return false;
    }
  };
}

function iconOf(module: Module): LucideIcon {
  if (module._tag === "part") return module.icon;
  const kind = module._tag === "new" ? module.listed._tag : module._tag;
  if (kind === "live") return Blocks;
  if (kind === "action") return ActionIcon;
  return kind === "preset" ? PresetIcon : toolIcon(module.id);
}

/** Whether it is switched off here, or stopped for everyone. */
function useStandingOf() {
  const off = [
    ...useAtomValue(pluginsOffAtom),
    ...useAtomValue(keymapsOffAtom),
  ];
  const stoppedHere = useAtomValue(stoppedHereAtom);
  return (module: Module): Pick<ShownModule, "isOff" | "stopped"> => {
    const id = module._tag === "new" ? undefined : module.switchId;
    if (id === undefined) return { isOff: false, stopped: undefined };
    return { isOff: off.includes(id), stopped: stoppedHere[id] };
  };
}

/** What a photo can show first, and then by name. */
const inOrder = (language: string) => (a: ShownModule, b: ShownModule) =>
  placeOf(a.module) - placeOf(b.module) ||
  a.name.localeCompare(b.name, language);

/** Modules in the words of the page: first what a photo can show, by name. */
function useShownModules(modules: readonly Module[]): readonly ShownModule[] {
  const t = useWords();
  const language = useLanguage();
  const nameOf = useNameOf();
  const aboutOf = useAboutOf(nameOf);
  const fromOf = useFromOf();
  const hasUpdate = useHasUpdate();
  const standingOf = useStandingOf();
  return modules
    .map((module): ShownModule => {
      const [about, from] = [aboutOf(module), fromOf(module)];
      const standing = standingOf(module);
      const tags: readonly ModuleTag[] = [
        ...(standing.isOff ? (["off"] as const) : []),
        ...(hasUpdate(module) ? (["update"] as const) : []),
        ...module.tags,
      ];
      return {
        ...{ module, about, from, ...standing, tags },
        ...{ name: nameOf(module), icon: iconOf(module) },
        said: [about ?? "", from ?? "", ...tags.map((tag) => t(`tag.${tag}`))],
      };
    })
    .sort(inOrder(language));
}

/** Every module there is. */
export const useModules = (): readonly ShownModule[] =>
  useShownModules(useAtomValue(modulesAtom));

/** One that is here, by what the editor calls its tool or its panel. */
const isSwitchedBy =
  (id: string) =>
  ({ module }: ShownModule): boolean =>
    module._tag !== "new" && module.switchId === id;

/**
 * The module that a page of the guide is about. A tool knows only the id of its
 * own module, and what comes from elsewhere is found as on its page.
 */
export function useModuleToExplain(id: string) {
  const here = useModules().find(isSwitchedBy(id));
  const { shown, state } = useModuleAt(id);
  return here ? { shown: here, state: "found" as const } : { shown, state };
}

/** The module at an address, which may be one that only its link leads to. */
export function useModuleAt(id: string): {
  readonly shown: ShownModule | undefined;
  readonly state: "found" | "gone" | "opening" | "unread";
  readonly isUnreviewed: boolean;
} {
  const linked = useAtomValue(linkedModuleAtom(id));
  const shown = useShownModules(useAtomValue(modulesAtAtom(id))).find(
    ({ module }) => module.id === id,
  );
  const behind = getOrElse(linked, () => null);
  const isUnreviewed =
    behind?.state === "linked" &&
    !!shown &&
    "listed" in shown.module &&
    shown.module.listed === behind.listed;
  const missing = isInitial(linked) || linked.waiting ? "opening" : "gone";
  return {
    ...{ shown, isUnreviewed },
    state: shown ? "found" : isFailure(linked) ? "unread" : missing,
  };
}
