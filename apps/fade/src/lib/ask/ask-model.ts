import type { Language } from "@shikanime-studio/design/i18n";
import type { Account, Kept } from "./accounts";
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
    /** Nothing when the provider didn't say. */
    readonly seesPictures?: boolean | undefined;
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
  const { model, name, seesPictures } = chosen;
  return Answerer.Provider({ account, model, name, seesPictures });
};

/**
 * Who answers: the choice of the person, or else the device first. The same one
 * as before must not count as new, since that would end the conversation.
 */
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
      const [{ id: model, name, seesPictures }] =
        OwnKey.providers[account.provider].models;
      return Answerer.Provider({ account, model, name, seesPictures });
    }
    return Answerer.None({ canGet: state !== "unavailable" });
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
