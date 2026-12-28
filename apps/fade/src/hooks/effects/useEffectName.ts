import type { OwnEffect } from "../../lib/effects/own-effects";
import { useWords } from "../../i18n/messages";
import { idIn } from "../../lib/effects/own-effects";

/** How an effect is called, also while it is not one yet. */
export function useEffectName() {
  const t = useWords();
  return ({ effect, source }: OwnEffect): string =>
    effect?.declaration.label ?? idIn(source) ?? t("effects.unnamed");
}
