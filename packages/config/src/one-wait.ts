import type { Rule } from "eslint";

/** As much of the tree as the rule looks at, which JSX is not a type of. */
interface Part {
  type: string;
  name?: Part | string;
  attributes?: Part[];
}

const nameOf = ({ name }: Part): string | undefined =>
  typeof name === "object" ? nameOf(name) : name;

const hasFallback = ({ attributes = [] }: Part) =>
  attributes.some((each) => nameOf(each) === "fallback");

/**
 * Every part of a page waits in the same way. A `Suspense` of its own takes the
 * page with it when something in it fails, and outlines alone are not read out.
 */
export const oneWait: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      suspense:
        "When something in it fails, the whole page goes: use `Part` of @shikanime-studio/foundation/loading/part.",
      outline:
        "Nothing says that it is loading: put it in `StudioWaiting`, or use `StudioBlockLoading`.",
    },
  },
  create(context) {
    const outlines: Rule.Node[] = [];
    let isSaid = false;
    return {
      JSXOpeningElement(node: Rule.Node & Part) {
        const name = nameOf(node);
        if (name === "StudioWaiting") isSaid = true;
        if (name === "Skeleton") outlines.push(node);
        if (name === "Suspense" && hasFallback(node)) {
          context.report({ node, messageId: "suspense" });
        }
      },
      "Program:exit": () => {
        if (isSaid) return;
        for (const node of outlines) {
          context.report({ node, messageId: "outline" });
        }
      },
    };
  },
};
