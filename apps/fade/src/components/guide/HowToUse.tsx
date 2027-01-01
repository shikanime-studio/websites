import type { AddedEffect } from "@shikanime-studio/images";
import type { Module } from "../../lib/plugins/modules";
import { useWords } from "../../i18n/messages";

interface HowToUseProps {
  module: Module;
  name: string;
  effect: AddedEffect | null;
}

/** Where a module is in Fade, and what to press, by what kind it is. */
export function HowToUse({ module, name, effect }: HowToUseProps) {
  const t = useWords();
  const say = () => {
    switch (module._tag === "new" ? module.listed._tag : module._tag) {
      case "action":
        return t("actions.where");
      case "live":
        return t("moduleGuide.live");
      case "preset":
        return t("moduleGuide.preset", { name });
      case "effect": {
        const group = effect?.declaration.workspace ?? "effects";
        return t("moduleGuide.effect", { group: t(`workspace.${group}`) });
      }
      // Fade has pages of its own about these.
      case "part":
      case "tool":
        return undefined;
    }
  };
  const said = say();
  return said === undefined ? null : (
    <>
      <h2>{t("moduleGuide.use")}</h2>
      <p>{said}</p>
    </>
  );
}
