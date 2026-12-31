import type { Rule } from "eslint";

/** A time as Effect reads it: `30 days`. */
const TimeAsText =
  "/^\\d+(\\.\\d+)? (nano|micro|milli|second|minute|hour|day|week)s?$/";

/** What takes how many, or how long, as its argument in this place. */
const TakesNumber = [
  { call: "[callee.property.name='limit']", place: 0 },
  { call: "[callee.name=/^set(Timeout|Interval)$/]", place: 1 },
  { call: "[callee.property.name=/^set(Timeout|Interval)$/]", place: 1 },
];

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
      ":not(BinaryExpression) > BinaryExpression[operator='*'][left.type=/^(Literal|BinaryExpression)$/][right.type=/^(Literal|BinaryExpression)$/]":
        refuse,
      ...Object.fromEntries(
        TakesNumber.map(({ call, place }) => [
          `CallExpression${call} > Literal.arguments:nth-child(${place + 1})`,
          refuseNumber,
        ]),
      ),
    };
  },
};
