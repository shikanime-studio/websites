import type { Rule, SourceCode } from "eslint";

type Node = NonNullable<Parameters<SourceCode["getText"]>[0]>;

/** A time as Effect reads it: `30 days`. */
const TimeAsText =
  "/^\\d+(\\.\\d+)? (nano|micro|milli|second|minute|hour|day|week)s?$/";

/** What takes how many, or how long, as its argument in this place. */
const TakesNumber = [
  { call: "[callee.property.name='limit']", place: 0 },
  { call: "[callee.name=/^set(Timeout|Interval)$/]", place: 1 },
  { call: "[callee.property.name=/^set(Timeout|Interval)$/]", place: 1 },
];

/** Only numbers, so not the formula of a drawing: `(turn + bend) * 2`. */
const isWrittenOut = (node: Node): boolean =>
  node.type === "BinaryExpression"
    ? isWrittenOut(node.left) && isWrittenOut(node.right)
    : node.type === "Literal";

/** Refuses what an app decides, where it is written into the code that uses it. */
export const hiddenChoice: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      hidden:
        "Take it as an option, and decide it in src/lib/policy.ts. See .agents/skills/add-setting/SKILL.md.",
    },
  },
  create: (context) => {
    const refuse = (node: Rule.Node) => {
      context.report({ node, messageId: "hidden" });
    };
    // One row, or no wait at all, is how the code works and no choice.
    const refuseNumber = (node: Rule.Node) => {
      if (node.type === "Literal" && Number(node.value) > 1) refuse(node);
    };
    return {
      [`Literal[value=${TimeAsText}]`]: refuse,
      // A time or a size that is worked out: 24 * 60 * 60 * 1000.
      ":not(BinaryExpression) > BinaryExpression[operator='*']": (
        node: Rule.Node,
      ) => {
        if (isWrittenOut(node)) refuse(node);
      },
      ...Object.fromEntries(
        TakesNumber.map(({ call, place }) => [
          `CallExpression${call} > Literal.arguments:nth-child(${place + 1})`,
          refuseNumber,
        ]),
      ),
    };
  },
};
