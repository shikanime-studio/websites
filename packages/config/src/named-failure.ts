import type { Rule } from "eslint";

/** As much of the tree as the rule looks at. */
interface Part {
  type: string;
  name?: unknown;
  params?: readonly unknown[];
}

/** A function that does not even take what went wrong. */
const looksAway = (part: Part | undefined) =>
  (part?.type === "ArrowFunctionExpression" ||
    part?.type === "FunctionExpression") &&
  part.params?.length === 0;

const isNamed = (part: Part, wanted: ReadonlySet<string>) =>
  typeof part.name === "string" && wanted.has(part.name);

const Catching: ReadonlySet<string> = new Set(["catch", "catchCause"]);
const Failing: ReadonlySet<string> = new Set(["onFailure", "onError"]);

/**
 * Refuses to drop a failure unseen: what catches it has to take it, to tell the
 * person or the log which one it was.
 */
export const namedFailure: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      dropped:
        "Take what went wrong: tell the person with useFailure, or log it. See .claude/skills/handle-errors/SKILL.md.",
      silent: "Say what is ignored in the log: Effect.ignore({ log: true }).",
    },
  },
  create: (context) => ({
    CatchClause(node) {
      if (!node.param) context.report({ node, messageId: "dropped" });
    },
    "CallExpression[callee.type='MemberExpression']": (
      node: Rule.Node & { callee: { property: Part }; arguments: Part[] },
    ) => {
      if (!isNamed(node.callee.property, Catching)) return;
      if (looksAway(node.arguments.at(-1)))
        context.report({ node, messageId: "dropped" });
    },
    Property(node) {
      if (isNamed(node.key, Failing) && looksAway(node.value))
        context.report({ node, messageId: "dropped" });
    },
    "MemberExpression[object.name='Effect'][property.name='ignore']": (
      node: Rule.Node & { parent: { arguments?: Part[] } },
    ) => {
      const isTold = node.parent.arguments?.at(-1)?.type === "ObjectExpression";
      if (!isTold) context.report({ node, messageId: "silent" });
    },
  }),
};
