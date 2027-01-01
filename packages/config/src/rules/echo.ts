import type { Rule } from "eslint";

/** They tie a sentence together, and say nothing of what it is about. */
const Ties = new Set(
  ["a an the this that these those it its they them their there here"]
    .concat("of to in on at for from with by as and so is are be was has have")
    .concat("does do what which who whose where how when")
    .join(" ")
    .split(" "),
);

const word = /[a-z]+/gi;
const hump = /([a-z\d])([A-Z])/g;
const endings = /(?:ies|ing|ed|es|s|e|y)$/;
const twice = /(.)\1$/;

/** `Opens`, `opened` and `open` are one word. */
const stemOf = (one: string) =>
  one.toLowerCase().replace(endings, "").replace(twice, "$1");

/** The words of a text, and those that a name is made of. */
const wordsOf = (text: string): readonly string[] =>
  Array.from(text.replace(hump, "$1 $2").matchAll(word), ([one]) =>
    one.toLowerCase(),
  );

/** Whether a comment has no word that isn't in the code as well. */
export function isEcho(comment: string, code: string): boolean {
  const said = wordsOf(comment).filter((one) => !Ties.has(one));
  const known = new Set(wordsOf(code).map(stemOf));
  return said.length > 0 && said.every((one) => known.has(stemOf(one)));
}

const starts = /^\/[/*]/;
const part = /^\/\//;
/** What tools read, and what shows an example or a name as it is written. */
const isForTools = /^[\s*]*(?:@|eslint|ts-|#|\/)|[@`\d]/;
/** A warning about the code under it, even in the same words. */
const isWarning = /\b(?:no|not|never|only|nothing|nobody)\b|n't\b/i;

/** Docs shows the comments of what a package exports, next to its name. */
const isExport = /^export\b/;

/**
 * Refuses a comment that says what the line under it says already. With
 * `"exports"` it leaves those alone that stand over an export.
 */
export const echo: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [{ enum: ["exports"] }],
    messages: {
      refused:
        "The code says this already. Take it out, or say why it is like that.",
    },
  },
  create: ({ sourceCode, options, report }) => ({
    Program() {
      const leavesExports = options[0] === "exports";
      const lineAt = (at: number) => sourceCode.lines[at - 1]?.trim() ?? "";
      for (const { loc, value } of sourceCode.getAllComments()) {
        if (!loc || isForTools.test(value) || isWarning.test(value)) continue;
        const [above, under] = [loc.start.line - 1, loc.end.line + 1];
        const isAlone = starts.test(lineAt(loc.start.line));
        // A line of several is half a sentence.
        const isPart = [above, under].some((at) => part.test(lineAt(at)));
        if (!isAlone || isPart) continue;
        const code = lineAt(under);
        if (leavesExports && isExport.test(code)) continue;
        if (isEcho(value, code)) report({ loc, messageId: "refused" });
      }
    },
  }),
};
