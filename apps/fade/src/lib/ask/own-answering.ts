import type { Language } from "@shikanime-studio/design/i18n";
import type { Answerer } from "./answerer";
import type { Answering } from "./answering";
import { BuiltInModel, Model, OwnKey } from "@shikanime-studio/harness";
import { Effect } from "effect";
import { Cloud, Laptop, MonitorCog } from "lucide-react";
import { openAccess } from "./access-store";
import { openAssistant } from "./companion";

/** What Fade comes with to answer in Ask: one module for each way to a model. */

/** Fade says some things to it in English, whatever the person speaks. */
export const optionsFor = (language: Language): BuiltInModel.Options => ({
  languages: language === "en" ? ["en"] : [language, "en"],
});

export const BrowserId = "browser";
export const ComputerId = "computer";

/** The module that has who answers, if anyone does. */
export const answeringOf = (answerer: Answerer): string | null => {
  switch (answerer._tag) {
    case "BuiltIn":
      return BrowserId;
    case "Provider":
      return answerer.account.provider;
    case "Assistant":
      return ComputerId;
    default:
      return null;
  }
};

const notOfIt = new Model.ModelFailed({
  ...{ reason: "missing", message: "This module has no such model" },
});

const browser: Answering = {
  ...{ id: BrowserId, title: "ai.browser", name: BrowserId, icon: Laptop },
  order: 10,
  open: (_, { language, seesPictures = false }) =>
    Effect.succeed(
      BuiltInModel.make({ ...optionsFor(language), seesPictures }),
    ),
};

const providers = OwnKey.ProviderId.literals.map((id, at): Answering => ({
  ...{ id, title: undefined, name: OwnKey.providers[id].name, icon: Cloud },
  order: 20 + at,
  open: (answerer, { seesPictures = false }) =>
    answerer._tag === "Provider" && answerer.account.provider === id
      ? Effect.map(openAccess(answerer.account.access), (access) => ({
          ...access,
          ...{ model: answerer.model, seesPictures },
        }))
      : Effect.fail(notOfIt),
}));

const computer: Answering = {
  ...{ id: ComputerId, title: "ask.companion", name: ComputerId },
  ...{ icon: MonitorCog, order: 40 },
  open: (answerer, { secret }) =>
    answerer._tag === "Assistant"
      ? Effect.succeed({ start: openAssistant(answerer.assistant, secret) })
      : Effect.fail(notOfIt),
};

export const ownAnswering: readonly Answering[] = [
  browser,
  ...providers,
  computer,
];
