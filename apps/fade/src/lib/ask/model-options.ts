import type { SelectorSection } from "@astryxdesign/core/Selector";
import type { Messages } from "@shikanime-studio/companion";
import type { Say } from "../../i18n/messages";
import type { Choice } from "./accounts";
import type { Answerer } from "./answerer";
import type { Companion } from "./companion";
import { OwnKey } from "@shikanime-studio/harness";
import { Struct } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { choiceOf, keptAtom, modelsAtom } from "./accounts";
import { assistants } from "./makers";
import { BrowserId, ComputerId } from "./own-answering";

/** The models that one can choose from, as a list to pick in. */

export const nameOf = (choice: Choice) =>
  "model" in choice ? `${choice.provider} ${choice.model}` : choice.provider;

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
  if (answerer._tag === "Assistant") return { provider: answerer.assistant };
  if (answerer._tag !== "Provider") return undefined;
  const { account, model, name } = answerer;
  return { provider: account.provider, model, name };
};

type State = "available" | "unavailable" | (string & {}) | null;

/** Whether the model of the browser is not there yet, but could be. */
export const canGet = (state: State) =>
  state !== null && state !== "available" && state !== "unavailable";

interface Here {
  readonly state: State;
  readonly companion: Companion;
  /** The modules that are on, and can answer. */
  readonly on: readonly string[];
}

/** Why it can't be chosen, when its module is off. */
const offIn = (on: readonly string[], id: string, t: Say) =>
  on.includes(id) ? undefined : { disabled: true, description: t("ask.isOff") };

const descriptionOf = (
  id: Messages.AssistantId,
  state: Messages.Found["state"] | undefined,
) => {
  if (state === "ready") return `ask.companion.with.${id}` as const;
  return state === "missing"
    ? "ask.companion.notInstalled"
    : "ask.companion.notConnected";
};

/** The assistants of this computer, greyed while they can't answer. */
const assistantOptions = ({ companion, on }: Here, t: Say) =>
  Struct.keys(assistants).map((id) => {
    const found =
      companion._tag === "Here"
        ? companion.assistants.find((one) => one.id === id)
        : undefined;
    return {
      ...{ value: id, label: assistants[id].name },
      disabled: found?.state !== "ready",
      description: t(descriptionOf(id, found?.state)),
      ...offIn(on, ComputerId, t),
    };
  });

const hereSection = (here: Here, t: Say): SelectorSection => ({
  type: "section",
  title: t("ai.here"),
  options: [
    {
      ...{ value: "browser", label: t("ai.browser") },
      disabled: here.state !== "available",
      ...(canGet(here.state) && { description: t("ai.browserToGet") }),
      ...(here.state === "unavailable" && {
        description: t("ai.browserMissing"),
      }),
      ...offIn(here.on, BrowserId, t),
    },
    ...assistantOptions(here, t),
  ],
});

/** What is chosen stays in sight, also when the provider leaves it out. */
function shownOf({ provider, models }: List, chosen: Choice | undefined) {
  if (chosen?.provider !== provider || !("model" in chosen)) return models;
  return models.some(({ id }) => id === chosen.model)
    ? models
    : [{ id: chosen.model, name: chosen.name, isFree: false }, ...models];
}

/** Every model by the name it has in the list, and the list itself. */
export function optionsOf(
  lists: readonly List[],
  here: Here,
  chosen: Choice | undefined,
  t: Say,
) {
  const choices = new Map<string, Choice>([
    ["browser", { provider: "browser" }],
    ...Struct.keys(assistants).map((provider): [string, Choice] => [
      provider,
      { provider },
    ]),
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
        ...offIn(here.on, list.provider, t),
      };
    }),
  }));
  return { choices, options: [hereSection(here, t), ...provided] };
}
