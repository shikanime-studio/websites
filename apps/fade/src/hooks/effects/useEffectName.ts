import type { OwnEffect } from "../../lib/effects/own-effects";
import { useWords } from "../../i18n/messages";
import { nameOf } from "../../lib/effects/own-effects";

/** How an effect is called, also while it is not one yet. */
export function useEffectName() {
  const t = useWords();
  return (effect: OwnEffect): string => nameOf(effect) ?? t("effects.unnamed");
}
