/// <reference path="./virtual.d.ts" />
import type { Page, Said } from "./page";
import { Array, Effect, Schema } from "effect";
import pages, { said } from "virtual:guide";
import { inGroups } from "#guide/internal/groups";
import { inLanguage } from "#guide/internal/languages";
import { besides } from "#guide/order";

export type { Page, Said, Text } from "./page";

/** The text of a page did not come, as without a connection. */
export class NotLoaded extends Schema.TaggedError<NotLoaded>()("NotLoaded", {
  path: Schema.String,
  cause: Schema.Defect(),
}) {}

/**
 * The pages that the app is built with, in reading order. One that isn't there
 * in the language is in English, as its `language` says.
 */
export const allIn = (language: string): readonly Page[] =>
  pages.map((page) => inLanguage(page, language));

/** The same pages, under what they are about. */
export const groupsIn = (language: string) => inGroups(allIn(language));

/** The pages to read before and after the one at a path. */
export const around = (path: string, language: string) =>
  besides(allIn(language), path);

/** The page at a path, if there is one. */
export const find = (path: string, language: string) =>
  Array.findFirst(allIn(language), (page) => page.path === path);

/** The text of a page, as HTML, with the titles in it. */
export const read = Effect.fn("Pages.read")(function* (page: Page) {
  return yield* Effect.tryPromise({
    try: () => page.load(),
    catch: (cause) => new NotLoaded({ path: page.path, cause }),
  });
});

/** The texts of the guide did not come, so a search knows only its titles. */
export class NotSaid extends Schema.TaggedError<NotSaid>()("NotSaid", {
  language: Schema.String,
  cause: Schema.Defect(),
}) {}

const saidIn = Effect.fnUntraced(function* (language: string) {
  const load = Object.hasOwn(said, language) ? said[language] : undefined;
  if (!load) return [];
  const { default: pages } = yield* Effect.tryPromise({
    try: load,
    catch: (cause) => new NotSaid({ language, cause }),
  });
  return pages.map(({ path, passages }) => [path, passages] as const);
});

/** What every page says, in the order and the languages of `allIn`. */
export const allSaid = Effect.fn("Pages.allSaid")(function* (language: string) {
  const all = allIn(language);
  const written = new Set(all.map((page) => page.language));
  const known = new Map(
    yield* Effect.forEach(written, (one) =>
      Effect.map(saidIn(one), (texts) => [one, new Map(texts)] as const),
    ),
  );
  return all.map(({ language: one, path }): Said => ({
    path,
    passages: known.get(one)?.get(path) ?? [],
  }));
});
