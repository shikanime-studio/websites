import type { Spot } from "@shikanime-studio/guide";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import * as Pages from "@shikanime-studio/guide/pages";
import { Effect, Option } from "effect";

/** The page for someone new. */
export const start: Spot.Spot = { path: "get-started" };

/** The text of a page, or null for one that there is not. */
export const readGuide = (path: string) =>
  Option.match(Pages.find(path, currentLanguage()), {
    onNone: () => Effect.succeed(null),
    onSome: (page) => Pages.read(page),
  });

/** What the browser calls a page of the guide. The first has the app's name. */
export const titleOf = (path: string, app: string): string =>
  Option.match(Pages.find(path, currentLanguage()), {
    onNone: () => app,
    onSome: ({ title }) =>
      `${title === app ? studioWords[currentLanguage()].guide : title} - ${app}`,
  });
