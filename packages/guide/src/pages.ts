/// <reference path="./virtual.d.ts" />
import type { Page } from "./page";
import { Array, Effect, Schema } from "effect";
import pages from "virtual:guide";
import { besides, inGroups } from "#guide/internal/groups";

export type { Page } from "./page";

/** The text of a page did not come, as without a connection. */
export class NotLoaded extends Schema.TaggedError<NotLoaded>()("NotLoaded", {
  path: Schema.String,
  cause: Schema.Defect(),
}) {}

/** The pages that the app is built with, in reading order. */
export const all: readonly Page[] = pages;

/** The same pages, under what they are about. */
export const groups = inGroups(all);

/** The pages to read before and after the one at a path. */
export const around = (path: string) => besides(all, path);

/** The page at a path, if there is one. */
export const find = (path: string) =>
  Array.findFirst(all, (page) => page.path === path);

/** The text of a page, as HTML. */
export const read = Effect.fn("Pages.read")(function* (page: Page) {
  const { html } = yield* Effect.tryPromise({
    try: () => page.load(),
    catch: (cause) => new NotLoaded({ path: page.path, cause }),
  });
  return html;
});
