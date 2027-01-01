/// <reference path="./virtual.d.ts" />
import type { Page } from "./page";
import { Array, Effect, Schema } from "effect";
import pages from "virtual:guide";
import { inGroups } from "#guide/internal/groups";
import { inLanguage } from "#guide/internal/languages";
import { besides } from "#guide/order";

export type { Page, Text } from "./page";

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
