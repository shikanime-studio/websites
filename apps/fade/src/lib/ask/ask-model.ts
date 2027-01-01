import type { Messages } from "@shikanime-studio/companion";
import type { Language } from "@shikanime-studio/design/i18n";
import type { Account, Kept } from "./accounts";
import type { Companion } from "./companion";
import type { MakerId } from "./makers";
import { BuiltInModel, OwnKey } from "@shikanime-studio/harness";
import { Data, Effect, Equal, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  family,
  fn,
  keepAlive,
  make,
  withEquality,
} from "effect/reactivity/Atom";
import { keptAtom, modelsAtom } from "./accounts";
import { companionAtom } from "./companion";
import { isAssistant } from "./makers";

/**
 * The model that answers: the one that the person chose. Until then it is the one
 * of the browser if it has one, else one at a provider where they are signed in, and
 * else an assistant of this computer.
 */

/** Fade says some things to it in English, whatever the person speaks. */
export const optionsFor = (language: Language): BuiltInModel.Options => ({
  languages: language === "en" ? ["en"] : [language, "en"],
});

/** Whether the browser has a model, or could get one. */
export const modelStateAtom = family((language: Language) =>
  keepAlive(make(BuiltInModel.availability(optionsFor(language)))),
);

export type Answerer = Data.TaggedEnum<{
  /** Not known yet. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Waiting: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  BuiltIn: {};
  Provider: {
    readonly account: Account;
    readonly model: string;
    readonly name: string;
    /** Nothing when the provider didn't say. */
    readonly seesPictures?: boolean | undefined;
  };
  /** One on the computer, which may not be running now. */
  Assistant: {
    readonly assistant: Messages.AssistantId;
    readonly state: "ready" | "missing" | "away";
  };
  /** The browser can get a model, or not even that. */
  None: { readonly canGet: boolean };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Answerer = Data.taggedEnum<Answerer>();

/** To whom it goes what the answerer is told. Null when it stays here. */
export const makerOf = (answerer: Answerer): MakerId | null => {
  if (answerer._tag === "Provider") return answerer.account.provider;
  return answerer._tag === "Assistant" ? answerer.assistant : null;
};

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

/**
 * Who answers: the choice of the person, or else the device first. The same one
 * as before must not count as new, since that would end the conversation.
 */
export const answererAtom = family((language: Language) =>
  make((get): Answerer => {
    const kept = get(keptAtom);
    const companion = get(companionAtom);
    const provided = providedBy(kept) ?? companionBy(kept, companion);
    if (provided) return provided;
    const state = AsyncResult.getOrElse(
      get(modelStateAtom(language)),
      () => null,
    );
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
