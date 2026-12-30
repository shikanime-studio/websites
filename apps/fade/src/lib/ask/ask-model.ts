import type { Language } from "@shikanime-studio/design/i18n";
import { BuiltInModel } from "@shikanime-studio/harness";
import { Effect, Stream } from "effect";
import { family, fn, keepAlive, make } from "effect/reactivity/Atom";

/** The model that answers. So far that is the one the browser brings. */

/** Fade says some things to it in English, whatever the person speaks. */
export const optionsFor = (language: Language): BuiltInModel.Options => ({
  languages: language === "en" ? ["en"] : [language, "en"],
});

/** Whether the browser has a model, or could get one. */
export const modelStateAtom = family((language: Language) =>
  keepAlive(make(BuiltInModel.availability(optionsFor(language)))),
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
