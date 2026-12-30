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
}

const page = /^[^?\0]+\.md$/;
const intro = /^([^?\0]+\.md)\?intro$/;

const moduleOf = (value: unknown) => ({
  code: `export default JSON.parse(${literal(JSON.stringify(value))});`,
  map: null,
});

/**
 * Lets an app import Markdown: `page.md` gives what `read` makes of it, and
 * `page.md?intro` only its title and what it says above its text, for a list.
 */
export function markdown({ read }: Options): Plugin {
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
      filter: { id: [page, intro] },
      // Vite is what calls it, and it wants a promise.
      handler(source, id) {
        const file = intro.exec(id)?.[1];
        if (file === undefined) return once(id, source).then(moduleOf);
        // eslint-disable-next-line no-restricted-syntax
        return Effect.runPromise(
          Effect.map(Markdown.frontOf(file, source), (front) =>
            moduleOf({ front, title: Markdown.titleOf(source) }),
          ),
        );
      },
    },
  };
}
