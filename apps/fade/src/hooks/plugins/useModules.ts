import type { LucideIcon } from "lucide-react";
import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { Module, ModuleWords } from "../../lib/plugins/modules";
import { useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { getOrElse, isFailure, isInitial } from "effect/reactivity/AsyncResult";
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

/** Every module in the words of the page: first what a photo can show, by name. */
export const useModules = (): readonly ShownModule[] =>
  useShownModules(useAtomValue(modulesAtom));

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

function useShownModules(modules: readonly Module[]): readonly ShownModule[] {
  const t = useWords();
  const words = useModuleWords();
  const language = useLanguage();
  const effectName = useEffectName();
  const presetName = usePresetName();
  const off = useAtomValue(pluginsOffAtom);
  const stoppedHere = useAtomValue(stoppedHereAtom);
  const { changes } = useAtomValue(effectsInDriveAtom);

  const nameOf = (module: Module): string => {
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
      case "new":
        return module.listed.name;
    }
  };
  const aboutOf = (module: Module): string | undefined => {
    switch (module._tag) {
      case "tool": {
        const key = `explain.${module.id}`;
        return isMessageKey(key) ? t(key) : words.hint(module.plugin);
      }
      case "part":
        return t(module.about, { name: nameOf(module) });
      default:
        return module.listed && aboutIn(module.listed, language);
    }
  };
  const madeFrom = (source: string): string | undefined => {
    const credit = creditIn(source);
    if (!credit) return undefined;
    const { name, author } = credit;
    return author === undefined
      ? t("making.from", { name })
      : t("making.fromBy", { name, author });
  };
  const fromOf = (module: Module): string | undefined => {
    if (module._tag === "tool" || module._tag === "part") return undefined;
    if (module._tag === "effect" && !module.effect.origin) {
      return madeFrom(module.effect.source) ?? t("plugins.yours");
    }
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
  /** From the marketplace, or from another device. */
  const hasUpdate = (module: Module): boolean => {
    if (module._tag === "action") {
      return actionUpdateFor(module.action, module.listed) !== undefined;
    }
    if (module._tag !== "effect" && module._tag !== "preset") return false;
    if (module._tag === "effect") {
      const { effect, listed } = module;
      return (
        changes.has(effect.key) ||
        updateFor(effect, listed ? [listed] : []) !== undefined
      );
    }
    const { preset, listed } = module;
    return presetUpdateFor(preset, listed ? [listed] : []) !== undefined;
  };
  const iconOf = (module: Module): LucideIcon => {
    if (module._tag === "part") return module.icon;
    if (
      module._tag === "action" ||
      (module._tag === "new" && module.listed._tag === "action")
    ) {
      return ActionIcon;
    }
    const isPreset =
      module._tag === "preset" ||
      (module._tag === "new" && module.listed._tag === "preset");
    return isPreset ? PresetIcon : toolIcon(module.id);
  };

  return modules
    .map((module): ShownModule => {
      const [about, from] = [aboutOf(module), fromOf(module)];
      const switchId = module._tag === "new" ? undefined : module.switchId;
      const isOff = switchId !== undefined && off.includes(switchId);
      const stopped =
        switchId === undefined ? undefined : stoppedHere[switchId];
      const tags: readonly ModuleTag[] = [
        ...(isOff ? (["off"] as const) : []),
        ...(hasUpdate(module) ? (["update"] as const) : []),
        ...module.tags,
      ];
      return {
        ...{ module, about, from, isOff, stopped, tags },
        ...{ name: nameOf(module), icon: iconOf(module) },
        said: [about ?? "", from ?? "", ...tags.map((tag) => t(`tag.${tag}`))],
      };
    })
    .sort(
      (a, b) =>
        placeOf(a.module) - placeOf(b.module) ||
        a.name.localeCompare(b.name, language),
    );
}
