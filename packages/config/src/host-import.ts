import type { Rule } from "eslint";

/** What Cloudflare gives a Worker, and Drizzle for its database. */
const OfHost = String.raw`/^(cloudflare:|drizzle-orm\/d1$)/`;

/** Each way to take something from another module. */
const Taking =
  ":matches(ImportDeclaration, ImportExpression, ExportNamedDeclaration, ExportAllDeclaration)";

/** Refuses to name the host of an app outside of the file for it. */
export const hostImport: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      host: "Take it from src/platform.ts. See .agents/skills/add-setting/SKILL.md.",
    },
  },
  create: (context) => ({
    [`${Taking}[source.value=${OfHost}]`]: (node: Rule.Node) => {
      context.report({ node, messageId: "host" });
    },
  }),
};
