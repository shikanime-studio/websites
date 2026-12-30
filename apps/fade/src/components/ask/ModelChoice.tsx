import type { SelectorSection } from "@astryxdesign/core/Selector";
import type { Choice } from "../../lib/ask/accounts";
import type { Answerer } from "../../lib/ask/ask-model";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { useWords } from "../../i18n/messages";
import { chooseModelAtom, keptAtom, modelsAtom } from "../../lib/ask/accounts";
import {
  answererAtom,
  modelProgressAtom,
  modelStateAtom,
} from "../../lib/ask/ask-model";
import { GetModel } from "./GetModel";

/** Beyond so many, one looks for a model by its name. */
const Few = 8;

type Provided = Exclude<Choice, { provider: "browser" }>;

const nameOf = (choice: Choice) =>
  choice.provider === "browser"
    ? choice.provider
    : `${choice.provider} ${choice.model}`;

/** The models of each provider that one is signed in at, by its name. */
const listsAtom = make((get) =>
  get(keptAtom).accounts.map(({ provider }) => {
    const now = get(modelsAtom(provider));
    const { models } = OwnKey.providers[provider];
    return {
      provider,
      models: AsyncResult.getOrElse(now, () => models),
      hasFailed: AsyncResult.isFailure(now),
    };
  }),
);

const chosenOf = (answerer: Answerer): Choice | undefined => {
  if (answerer._tag === "BuiltIn") return { provider: "browser" };
  if (answerer._tag !== "Provider") return undefined;
  const { account, model, name } = answerer;
  return { provider: account.provider, model, name };
};

/** Which model answers: that of the browser, or any at a provider. */
export function ModelChoice() {
  const t = useWords();
  const language = useLanguage();
  const lists = useAtomValue(listsAtom);
  const state = AsyncResult.getOrElse(
    useAtomValue(modelStateAtom(language)),
    () => null,
  );
  const isGetting = useAtomValue(modelProgressAtom) !== null;
  const chosen = chosenOf(useAtomValue(answererAtom(language)));
  const choose = useAtomSet(chooseModelAtom);

  const choices = new Map<string, Choice>([
    ["browser", { provider: "browser" }],
  ]);
  const canGet =
    state !== null && state !== "available" && state !== "unavailable";
  const options: SelectorSection[] = [
    {
      type: "section",
      title: t("ai.here"),
      options: [
        {
          ...{ value: "browser", label: t("ai.browser") },
          disabled: state !== "available",
          ...(canGet && { description: t("ai.browserToGet") }),
          ...(state === "unavailable" && {
            description: t("ai.browserMissing"),
          }),
        },
      ],
    },
    ...lists.map(({ provider, models }): SelectorSection => {
      const isListed = models.some(
        ({ id }) => chosen?.provider === provider && chosen.model === id,
      );
      // What is chosen stays in sight, also when the provider leaves it out.
      const all =
        chosen?.provider === provider && !isListed
          ? [{ id: chosen.model, name: chosen.name, isFree: false }, ...models]
          : models;
      return {
        type: "section",
        title: OwnKey.providers[provider].name,
        options: all.map(({ id, name, isFree = false }) => {
          const choice: Provided = { provider, model: id, name };
          choices.set(nameOf(choice), choice);
          return {
            ...{ value: nameOf(choice), label: name },
            ...(isFree && { description: t("ai.free") }),
          };
        }),
      };
    }),
  ];
  const failed = lists.filter(({ hasFailed }) => hasFailed);

  return (
    <StudioSetting
      below={
        (failed.length > 0 || canGet || isGetting) && (
          <>
            {failed.map(({ provider }) => (
              <div key={provider} role="status">
                <Text type="supporting">
                  {t("ai.notListed", {
                    provider: OwnKey.providers[provider].name,
                  })}
                </Text>
              </div>
            ))}
            {(canGet || isGetting) && <GetModel />}
          </>
        )
      }
      hint={t("ai.modelWhy")}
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
