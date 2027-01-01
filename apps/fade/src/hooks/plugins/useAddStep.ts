import type { NewStep } from "../../lib/plugins/new-step";
import type { ShownModule } from "./useModules";
import { RegistryContext, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { use } from "react";
import { useWords } from "../../i18n/messages";
import { isStep, triedOf } from "../../lib/plugins/modules";
import { askedStepAtom } from "../../lib/plugins/new-step";
import { hasPhotoAtom, triedValuesAtom } from "../../lib/plugins/tried-atoms";

/**
 * What adds a step with a module to the open photo, with its sliders where they
 * are on this page, and leads there. Nothing for a module that makes no step.
 */
export function useAddStep({ module, name, isOff }: ShownModule) {
  const t = useWords();
  const registry = use(RegistryContext);
  const navigate = useNavigate();
  const ask = useAtomSet(askedStepAtom);
  const isOpen = useAtomValue(hasPhotoAtom);
  const tried = triedOf(module);
  if (!tried || !isStep(module)) return null;

  const stepOf = (): NewStep => {
    if (module._tag === "preset")
      return { _tag: "preset", preset: { ...module.preset, name } };
    const id = tried._tag === "own" ? tried.effect.declaration.id : tried.id;
    const values = registry.get(triedValuesAtom(tried));
    return { _tag: "module", id, name, values };
  };
  const isOn = module._tag !== "new" && !isOff;
  const whyNot = !isOn
    ? t("plugins.turnOnFirst", { name })
    : isOpen
      ? undefined
      : t("plugins.openFirst");
  const add = () => {
    ask(stepOf());
    void navigate({ to: "/project/{-$project}", search: {} });
  };
  return { add, whyNot };
}
