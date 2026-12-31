import type { Rule } from "eslint";

/** As much of the tree as the rule looks at, which JSX is not a type of. */
interface Part {
  type: string;
  name?: Part | string;
  attributes?: Part[];
}

/** What takes the place of each, and waits with a ring. */
const Instead = new Map([
  ["img", "StudioPicture"],
  ["Avatar", "StudioAvatar"],
]);

const nameOf = ({ name }: Part): string | undefined =>
  typeof name === "object" ? nameOf(name) : name;

/** Whether it may have an address. One with initials alone loads nothing. */
const mayLoad = ({ attributes = [] }: Part) =>
  attributes.some(
    (each) => each.type === "JSXSpreadAttribute" || nameOf(each) === "src",
  );

/** Refuses a picture that leaves its place empty until it is loaded. */
export const loadingPicture: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      empty:
        "Its place is empty until it is loaded: use {{instead}} of @shikanime-studio/design.",
    },
  },
  create: (context) => ({
    JSXOpeningElement(node: Rule.Node & Part) {
      const instead = Instead.get(nameOf(node) ?? "");
      if (!instead || !mayLoad(node)) return;
      context.report({ node, messageId: "empty", data: { instead } });
    },
  }),
};
