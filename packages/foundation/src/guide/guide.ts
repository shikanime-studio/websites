import type { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { Effect, Option } from "effect";

/** Where every app has its guide. `vite.config.ts` says it to the plugin. */
export const GuideAddress = "/guide";

/** The page for someone new. */
export const start: Spot.Spot = { path: "get-started" };

/** The text of a page, or null for one that there is not. */
export const readGuide = (path: string) =>
  Option.match(Pages.find(path), {
    onNone: () => Effect.succeed(null),
    onSome: (page) => Pages.read(page),
  });

/** What the lists call a page of the guide, or nothing without it. */
export const labelOf = (path: string): string =>
  Option.match(Pages.find(path), {
    onNone: () => "",
    onSome: ({ label }) => label,
  });

/** What the browser calls a page of the guide. */
export const titleOf = (path: string, app: string): string =>
  Option.match(Pages.find(path), {
    onNone: () => app,
    onSome: ({ title }) => (title === app ? app : `${title} - ${app}`),
  });
