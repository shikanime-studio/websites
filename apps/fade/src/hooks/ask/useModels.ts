import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { chooseModelAtom } from "../../lib/ask/accounts";
import {
  answererAtom,
  answeringIdsAtom,
  modelStateAtom,
} from "../../lib/ask/ask-model";
import { companionAtom } from "../../lib/ask/companion";
import { chosenOf, listsAtom, optionsOf } from "../../lib/ask/model-options";

/** What this device has, and what of all that may answer. */
export const useModelsHere = () => {
  const state = useAtomValue(modelStateAtom(useLanguage()));
  return {
    state: AsyncResult.getOrElse(state, () => null),
    companion: useAtomValue(companionAtom),
    on: useAtomValue(answeringIdsAtom),
  };
};

/** The models to choose from, the one that answers, and choosing another. */
export function useModels() {
  const t = useWords();
  const chosen = chosenOf(useAtomValue(answererAtom(useLanguage())));
  const here = useModelsHere();
  const choose = useAtomSet(chooseModelAtom);
  return {
    ...optionsOf(useAtomValue(listsAtom), here, chosen, t),
    ...{ chosen, choose },
  };
}
