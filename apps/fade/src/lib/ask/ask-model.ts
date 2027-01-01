import type { Language } from "@shikanime-studio/design/i18n";
import type { Data } from "effect";
import type { Kept } from "./accounts";
import { BuiltInModel, OwnKey } from "@shikanime-studio/harness";
import { Effect, Equal, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  family,
  fn,
  keepAlive,
  make,
  withEquality,
} from "effect/reactivity/Atom";
import { answeringAtom } from "../plugins/plugin-atoms";
import { keptAtom, modelsAtom } from "./accounts";
import { Answerer } from "./answerer";
import { Companion, companionAtom } from "./companion";
import { isAssistant } from "./makers";
import { BrowserId, ComputerId, optionsFor } from "./own-answering";

/**
 * The model that answers: the one that the person chose. Until then it is the one
 * of the browser if it has one, else one at a provider where they are signed in, and
 * else an assistant of this computer.
 */

/** Whether the browser has a model, or could get one. */
export const modelStateAtom = family((language: Language) =>
  keepAlive(make(BuiltInModel.availability(optionsFor(language)))),
);

/** The model that was chosen at a provider, if one is still signed in there. */
const providedBy = ({ accounts, chosen }: Kept): Answerer | null => {
  if (!chosen || !("model" in chosen)) return null;
  const account = accounts.find(({ provider }) => provider === chosen.provider);
  if (!account) return null;
  const { model, name, seesPictures } = chosen;
  return Answerer.Provider({ account, model, name, seesPictures });
};

/** The assistant on the computer that was chosen, and whether it can answer. */
const companionBy = (
  { chosen }: Kept,
  companion: Companion,
): Answerer | null => {
  const assistant = chosen?.provider;
  if (!isAssistant(assistant)) return null;
  const found =
    companion._tag === "Here"
      ? companion.assistants.find(({ id }) => id === assistant)
      : undefined;
  return Answerer.Assistant({ assistant, state: found?.state ?? "away" });
};

/** Who connected one has nothing left to choose, if no other model is there. */
const firstHere = (companion: Companion): Answerer | null => {
  if (companion._tag !== "Here") return null;
  const first = companion.assistants.find(({ state }) => state === "ready");
  return first
    ? Answerer.Assistant({ assistant: first.id, state: "ready" })
    : null;
};

/** The ids of the modules that are on, and can answer. */
export const answeringIdsAtom = make((get) =>
  get(answeringAtom).map(({ id }) => id),
).pipe(withEquality(Equal.equals));

/** Where the person is signed in and what they chose, without what is off. */
const usableAtom = make((get): Kept => {
  const kept = get(keptAtom);
  const ids = get(answeringIdsAtom);
  const { chosen } = kept;
  const has = isAssistant(chosen?.provider) ? ComputerId : chosen?.provider;
  return {
    ...kept,
    accounts: kept.accounts.filter(({ provider }) => ids.includes(provider)),
    chosen: has !== undefined && ids.includes(has) ? chosen : null,
  };
});

/** The assistants of the computer, if they may answer. The camera stays. */
const usableCompanionAtom = make((get) =>
  get(answeringIdsAtom).includes(ComputerId)
    ? get(companionAtom)
    : Companion.Off(),
);

/** What the browser says of its model, or null while it is not known. */
const usableStateAtom = family((language: Language) =>
  make((get) =>
    get(answeringIdsAtom).includes(BrowserId)
      ? AsyncResult.getOrElse(get(modelStateAtom(language)), () => null)
      : "unavailable",
  ),
);

/**
 * Who answers: the choice of the person, or else the device first. The same one
 * as before must not count as new, since that would end the conversation.
 */
export const answererAtom = family((language: Language) =>
  make((get): Answerer => {
    const kept = get(usableAtom);
    const companion = get(usableCompanionAtom);
    const provided = providedBy(kept) ?? companionBy(kept, companion);
    if (provided) return provided;
    const state = get(usableStateAtom(language));
    if (state === null) return Answerer.Waiting();
    if (state === "available") return Answerer.BuiltIn();
    const [account] = kept.accounts;
    if (account) {
      const [{ id: model, name, seesPictures }] =
        OwnKey.providers[account.provider].models;
      return Answerer.Provider({ account, model, name, seesPictures });
    }
    return (
      firstHere(companion) ?? Answerer.None({ canGet: state !== "unavailable" })
    );
  }).pipe(withEquality<Answerer>(Equal.equals)),
);

/** The browser's model may be there, and not know how to look at a picture. */
const canBrowserSeeAtom = family((language: Language) =>
  keepAlive(
    make(
      Effect.map(
        BuiltInModel.availability({
          ...optionsFor(language),
          seesPictures: true,
        }),
        (state) => state === "available",
      ),
    ),
  ),
);

/** One that was chosen before this was known is looked up in the list. */
const canListedSee = (
  { account: { provider }, model }: AtProvider,
  listed: ReadonlyArray<OwnKey.ModelChoice>,
): boolean =>
  [...listed, ...OwnKey.providers[provider].models].find(
    ({ id }) => id === model,
  )?.seesPictures ?? false;

type AtProvider = Data.TaggedEnum.Value<Answerer, "Provider">;

/** Whether who answers can be shown a picture. */
export const seesPicturesAtom = family((language: Language) =>
  make((get): boolean => {
    const answerer = get(answererAtom(language));
    if (answerer._tag === "BuiltIn") {
      return AsyncResult.getOrElse(
        get(canBrowserSeeAtom(language)),
        () => false,
      );
    }
    if (answerer._tag === "Assistant") return true;
    if (answerer._tag !== "Provider") return false;
    if (answerer.seesPictures !== undefined) return answerer.seesPictures;
    const listed = get(modelsAtom(answerer.account.provider));
    return canListedSee(
      answerer,
      AsyncResult.getOrElse(listed, () => []),
    );
  }),
);

/** How much of the model is here, up to 1, while it is on its way. */
export const modelProgressAtom = keepAlive(make<number | null>(null));

/** Gets the model, which takes a press of the person. */
export const getModelAtom = fn((language: Language, get) =>
  Stream.fromEffect(Effect.succeed(0)).pipe(
    Stream.concat(BuiltInModel.download(optionsFor(language))),
    Stream.runForEach((part) =>
      Effect.sync(() => get.set(modelProgressAtom, part)),
    ),
    Effect.ensuring(
      Effect.sync(() => {
        get.set(modelProgressAtom, null);
        get.refresh(modelStateAtom(language));
      }),
    ),
  ),
);
