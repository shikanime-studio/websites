import type { Language } from "@shikanime-studio/design/i18n";
import type { Account, Kept } from "./accounts";
import { BuiltInModel, OwnKey } from "@shikanime-studio/harness";
import { Data, Effect, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, fn, keepAlive, make } from "effect/reactivity/Atom";
import { keptAtom } from "./accounts";

/**
 * The model that answers: the one that the person chose. Until then it is the one
 * of the browser if it has one, and else one at a provider where they are signed in.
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
  };
  /** The browser can get a model, or not even that. */
  None: { readonly canGet: boolean };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Answerer = Data.taggedEnum<Answerer>();

/** The model that was chosen at a provider, if one is still signed in there. */
const providedBy = ({ accounts, chosen }: Kept): Answerer | null => {
  if (!chosen || chosen.provider === "browser") return null;
  const account = accounts.find(({ provider }) => provider === chosen.provider);
  if (!account) return null;
  const { model, name } = chosen;
  return Answerer.Provider({ account, model, name });
};

/** Who answers: the choice of the person, or else the device first. */
export const answererAtom = family((language: Language) =>
  make((get): Answerer => {
    const kept = get(keptAtom);
    const provided = providedBy(kept);
    if (provided) return provided;
    const state = AsyncResult.getOrElse(
      get(modelStateAtom(language)),
      () => null,
    );
    if (state === null) return Answerer.Waiting();
    if (state === "available") return Answerer.BuiltIn();
    const [account] = kept.accounts;
    if (account) {
      const [{ id: model, name }] = OwnKey.providers[account.provider].models;
      return Answerer.Provider({ account, model, name });
    }
    return Answerer.None({ canGet: state !== "unavailable" });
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
