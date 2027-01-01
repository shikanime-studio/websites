import type { Language } from "@shikanime-studio/design/i18n";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { chooseModelAtom } from "../../lib/ask/accounts";
import {
  answererAtom,
  answeringIdsAtom,
  modelProgressAtom,
  modelStateAtom,
} from "../../lib/ask/ask-model";
import { companionAtom } from "../../lib/ask/companion";
import {
  canGet,
  chosenOf,
  listsAtom,
  nameOf,
  optionsOf,
} from "../../lib/ask/model-options";
import { BrowserId } from "../../lib/ask/own-answering";
import { GetModel } from "./GetModel";

/** Beyond so many, one looks for a model by its name. */
const Few = 8;

/** What this device has, and what of all that may answer. */
const useHere = (language: Language) => ({
  state: AsyncResult.getOrElse(
    useAtomValue(modelStateAtom(language)),
    () => null,
  ),
  companion: useAtomValue(companionAtom),
  on: useAtomValue(answeringIdsAtom),
});

/** Which model answers: that of the browser, or any at a provider. */
export function ModelChoice() {
  const t = useWords();
  const language = useLanguage();
  const lists = useAtomValue(listsAtom);
  const here = useHere(language);
  const isGetting = useAtomValue(modelProgressAtom) !== null;
  const chosen = chosenOf(useAtomValue(answererAtom(language)));
  const choose = useAtomSet(chooseModelAtom);
  const { choices, options } = optionsOf(lists, here, chosen, t);
  const failed = lists.filter(({ hasFailed }) => hasFailed);
  const isToGet =
    (here.on.includes(BrowserId) && canGet(here.state)) || isGetting;

  return (
    <StudioSetting
      below={
        (failed.length > 0 || isToGet) && (
          <>
            {failed.map(({ provider }) => (
              <NotListed key={provider} provider={provider} />
            ))}
            {isToGet && <GetModel />}
          </>
        )
      }
      name={t("ask.model")}
    >
      <Selector
        hasSearch={choices.size > Few}
        isLabelHidden
        label={t("ask.model")}
        onChange={(value: string) => {
          const choice = choices.get(value);
          if (choice) choose(choice);
        }}
        options={options}
        placeholder={t("ai.none")}
        searchPlaceholder={t("ai.search")}
        {...(chosen ? { value: nameOf(chosen) } : {})}
      />
    </StudioSetting>
  );
}

function NotListed({ provider }: { provider: OwnKey.ProviderId }) {
  const t = useWords();
  return (
    <div role="status">
      <Text type="supporting">
        {t("ai.notListed", { provider: OwnKey.providers[provider].name })}
      </Text>
    </div>
  );
}
