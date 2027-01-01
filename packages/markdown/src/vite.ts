import type { Plugin } from "vite";
import { Effect } from "effect";
import * as Markdown from "#markdown/markdown";
import { literal } from "#markdown/script";

/** What an app makes of its Markdown. */
export interface Options {
  /**
   * Makes what a file gives to who imports it, which must be fit for JSON. Two
   * parts of a build ask for the same file, and it is read once.
   */
  readonly read: (
    file: string,
    source: string,
  ) => Effect.Effect<unknown, unknown>;
  /** Languages of code that the app draws, which a search doesn't look in. */
  readonly drawn?: readonly string[];
}

const page = /^[^?\0]+\.md$/;
const intro = /^([^?\0]+\.md)\?intro$/;
const headings = /^([^?\0]+\.md)\?headings$/;

const passages = /^([^?\0]+\.md)\?passages$/;

const moduleOf = (value: unknown) => ({
  code: `export default JSON.parse(${literal(JSON.stringify(value))});`,
  map: null,
});

/** What a list of pages has of one. */
const introOf = (file: string, source: string) =>
  Effect.map(Markdown.frontOf(file, source), (front) => ({
    front,
    title: Markdown.titleOf(source),
  }));

const headingsOf = (file: string, source: string) =>
  Effect.map(Markdown.render(file, source), (page) => page.headings);

/** What is asked of a file with a query, without the whole page. */
const partsWith = (drawn: readonly string[]) =>
  [
    [intro, introOf],
    [headings, headingsOf],
    [
      passages,
      (file: string, source: string) =>
        Effect.map(Markdown.render(file, source), (page) =>
          Markdown.passagesOf(page, { drawn }),
        ),
    ],
  ] as const;

function partOf(
  source: string,
  id: string,
  parts: ReturnType<typeof partsWith>,
) {
  for (const [asked, read] of parts) {
    const file = asked.exec(id)?.[1];
    if (file !== undefined) return read(file, source);
  }
  return undefined;
}

/**
 * Lets an app import Markdown: `page.md` gives what `read` makes of it,
 * `page.md?intro` only its title and what it says above its text, for a list,
 * `page.md?headings` only the headings in it, and `page.md?passages` what it says
 * under each, without marks, for a search.
 */
export function markdown({ read, drawn = [] }: Options): Plugin {
  const parts = partsWith(drawn);
  const known = new Map<string, { source: string; value: Promise<unknown> }>();
  const once = (file: string, source: string) => {
    const before = known.get(file);
    if (before?.source === source) return before.value;
    // eslint-disable-next-line no-restricted-syntax
    const value = Effect.runPromise(read(file, source));
    known.set(file, { source, value });
    return value;
  };
  return {
    name: "studio:markdown",
    enforce: "pre",
    transform: {
      filter: { id: [page, intro, headings, passages] },
      // Vite is what calls it, and it wants a promise.
      handler(source, id) {
        const part = partOf(source, id, parts);
        if (part === undefined) return once(id, source).then(moduleOf);
        // eslint-disable-next-line no-restricted-syntax
        return Effect.runPromise(Effect.map(part, moduleOf));
      },
    },
  };
}
