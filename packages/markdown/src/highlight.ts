import type { HastPluginDefinition } from "satteri";
import { Effect } from "effect";
import { bundledLanguages, codeToHast, codeToHtml } from "shiki";

/** The studio's own grey for text, as that of comments is too faint. */
const grey = "var(--color-text-secondary)";

/**
 * Both at once: the browser takes the one of the page's theme. The usual light
 * one is too faint on the ground of the studio's code (WCAG AA).
 */
const colors = {
  themes: { light: "github-light-high-contrast", dark: "github-dark" },
  colorReplacements: {
    "github-light-high-contrast": { "#66707b": grey },
    "github-dark": { "#6a737d": grey },
  },
  defaultColor: "light-dark()",
} as const;

const known = (language: string) =>
  language in bundledLanguages ? language : "text";

/** A piece of code in colors, as HTML. */
export const toHtml = Effect.fn("Highlight.toHtml")(function* (
  code: string,
  language: string,
) {
  // The themes and languages come with it, so it fails only if we are wrong.
  return yield* Effect.promise(() =>
    codeToHtml(code, { ...colors, lang: known(language) }),
  );
});

const prefix = "language-";
const ending = /\n$/;

/**
 * Gives the code in a text its colors, as a plugin of `Markdown.render`. Code in
 * the languages of `except` is left for the page to do something with.
 */
export const plugin = (
  except: readonly string[] = [],
): HastPluginDefinition => ({
  name: "highlight",
  element: {
    filter: ["pre"],
    visit(node, context) {
      const [code] = node.children;
      if (code?.type !== "element" || code.tagName !== "code") return undefined;
      const { className } = code.properties;
      const language = (Array.isArray(className) ? className : [])
        .map(String)
        .find((name) => name.startsWith(prefix))
        ?.slice(prefix.length);
      if (language !== undefined && except.includes(language)) return undefined;
      const text = context.textContent(code).replace(ending, "");
      return codeToHast(text, {
        ...colors,
        lang: known(language ?? "text"),
      }).then(({ children: [pre] }) =>
        pre?.type === "element" ? pre : undefined,
      );
    },
  },
});
