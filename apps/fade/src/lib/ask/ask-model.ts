import type { Language } from "@shikanime-studio/design/i18n";
import type { OwnKey } from "@shikanime-studio/harness";
import { BuiltInModel } from "@shikanime-studio/harness";
import { Effect, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, fn, keepAlive, make } from "effect/reactivity/Atom";
import { keptAtom } from "./own-key";

/**
 * The model that answers: the one of the browser if it has one, and else one at a
 * provider, with the key of the person.
 */

/** Fade says some things to it in English, whatever the person speaks. */
export const optionsFor = (language: Language): BuiltInModel.Options => ({
  languages: language === "en" ? ["en"] : [language, "en"],
});

/** Whether the browser has a model, or could get one. */
export const modelStateAtom = family((language: Language) =>
  keepAlive(make(BuiltInModel.availability(optionsFor(language)))),
);

export type Answerer =
  /** Not known yet. */
  | { readonly _tag: "Waiting" }
  | { readonly _tag: "BuiltIn" }
  | { readonly _tag: "OwnKey"; readonly own: OwnKey.OwnKey }
  /** The browser can get a model, or not even that. */
  | { readonly _tag: "None"; readonly canGet: boolean };

/** Who answers: the device first, unless the person wants it the other way. */
export const answererAtom = family((language: Language) =>
  make((get): Answerer => {
    const kept = get(keptAtom);
    if (kept?.isFirst) return { _tag: "OwnKey", own: kept.own };
    const state = AsyncResult.getOrElse(
      get(modelStateAtom(language)),
      () => null,
    );
    if (state === null) return { _tag: "Waiting" };
    if (state === "available") return { _tag: "BuiltIn" };
    if (kept) return { _tag: "OwnKey", own: kept.own };
    return { _tag: "None", canGet: state !== "unavailable" };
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
