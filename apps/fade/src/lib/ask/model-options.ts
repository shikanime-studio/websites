import type { SelectorSection } from "@astryxdesign/core/Selector";
import type { Say } from "../../i18n/messages";
import type { Choice } from "./accounts";
import type { Answerer } from "./ask-model";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { choiceOf, keptAtom, modelsAtom } from "./accounts";

/** The models that one can choose from, as a list to pick in. */

export const nameOf = (choice: Choice) =>
  choice.provider === "browser"
    ? choice.provider
    : `${choice.provider} ${choice.model}`;

/** The models of each provider that one is signed in at, by its name. */
export const listsAtom = make((get) =>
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

type List = ReturnType<typeof listsAtom.read>[number];

export const chosenOf = (answerer: Answerer): Choice | undefined => {
  if (answerer._tag === "BuiltIn") return { provider: "browser" };
  if (answerer._tag !== "Provider") return undefined;
  const { account, model, name } = answerer;
  return { provider: account.provider, model, name };
};

type State = "available" | "unavailable" | (string & {}) | null;

/** Whether the model of the browser is not there yet, but could be. */
export const canGet = (state: State) =>
  state !== null && state !== "available" && state !== "unavailable";

const browserSection = (state: State, t: Say): SelectorSection => ({
  type: "section",
  title: t("ai.here"),
  options: [
    {
      ...{ value: "browser", label: t("ai.browser") },
      disabled: state !== "available",
      ...(canGet(state) && { description: t("ai.browserToGet") }),
      ...(state === "unavailable" && { description: t("ai.browserMissing") }),
    },
  ],
});

/** What is chosen stays in sight, also when the provider leaves it out. */
function shownOf({ provider, models }: List, chosen: Choice | undefined) {
  if (chosen?.provider !== provider) return models;
  return models.some(({ id }) => id === chosen.model)
    ? models
    : [{ id: chosen.model, name: chosen.name, isFree: false }, ...models];
}

/** Every model by the name it has in the list, and the list itself. */
export function optionsOf(
  lists: readonly List[],
  state: State,
  chosen: Choice | undefined,
  t: Say,
) {
  const choices = new Map<string, Choice>([
    ["browser", { provider: "browser" }],
  ]);
  const provided = lists.map((list): SelectorSection => ({
    type: "section",
    title: OwnKey.providers[list.provider].name,
    options: shownOf(list, chosen).map((listed) => {
      const { name, isFree = false } = listed;
      const choice = choiceOf(list.provider, listed);
      choices.set(nameOf(choice), choice);
      return {
        ...{ value: nameOf(choice), label: name },
        ...(isFree && { description: t("ai.free") }),
      };
    }),
  }));
  return { choices, options: [browserSection(state, t), ...provided] };
}
