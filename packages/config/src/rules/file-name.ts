import type { Rule } from "eslint";
import { basename } from "node:path";

/** Two capitals before a small letter are a word of one letter: `XAxis`. */
const cases = {
  kebab: /^[a-z\d]+(?:-[a-z\d]+)*$/,
  camel: /^(?!.*[A-Z]{2}(?![a-z]))[a-z][a-zA-Z\d]*$/,
  pascal: /^(?!.*[A-Z]{2}(?![a-z]))[A-Z][a-zA-Z\d]*$/,
};

export type Case = keyof typeof cases;

const leading = /^_+/;
/** What an address needs in the name of a route, such as `$name`. */
const signs = /[^\w-]+/;

/** Whether a file is called in that way. What is after a dot doesn't count. */
export function isNamedIn(way: Case, path: string): boolean {
  const [name = ""] = basename(path).split(".");
  if (name === "index") return true;
  const words = name.replace(leading, "").split(signs).filter(Boolean);
  return words.every((word) => cases[way].test(word));
}

/** Files are called in the way given as its option. See `apps/AGENTS.md`. */
export const fileName: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [{ enum: Object.keys(cases) }],
    messages: { refused: "Files here are called in {{way}} case." },
  },
  create: (context) => ({
    Program(node) {
      const [way]: Case[] = context.options;
      if (way && !isNamedIn(way, context.physicalFilename))
        context.report({ node, messageId: "refused", data: { way } });
    },
  }),
};
