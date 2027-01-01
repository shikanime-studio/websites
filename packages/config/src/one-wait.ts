import type { Rule } from "eslint";

/** As much of the tree as the rule looks at, which JSX is not a type of. */
interface Part {
  type: string;
  name?: Part | string;
  attributes?: Part[];
  parent?: Part;
}

const nameOf = ({ name }: Part): string | undefined =>
  typeof name === "object" ? nameOf(name) : name;

const hasFallback = ({ attributes = [] }: Part) =>
  attributes.some((each) => nameOf(each) === "fallback");

/** The outlines that all apps share, for the place of what loads. */
const Outline = /^Studio(?:Block|Cards|Content|Form|Rows)Loading$/;

/** Whether it is handed over as what stands there meanwhile. */
function isWaiting(node: Part | undefined): boolean {
  if (!node) return false;
  const isGiven = node.type === "JSXAttribute" && nameOf(node) === "waiting";
  return isGiven || isWaiting(node.parent);
}

/** Of a component that only names an outline, for others to hand over. */
const OutlineFile = /Loading\.tsx$/;

/**
 * Every part of a page waits in the same way, and shows once all of it is there. A `Suspense` of its own takes the
 * page with it when something in it fails. An outline that an app draws by itself
 * looks like no other, and one beside what loads flashes.
 */
export const oneWait: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      suspense:
        "When something in it fails, the whole page goes: use `Part` of @shikanime-studio/foundation/loading/part.",
      skeleton:
        "It looks like no other outline: use `StudioCardsLoading`, `StudioRowsLoading`, `StudioFormLoading` or `StudioBlockLoading`.",
      outline:
        "It would flash, and the rest come piece by piece: give it to `Loaded`, `Part` or `StudioTogether` as `waiting`.",
    },
  },
  create: (context) => ({
    JSXOpeningElement(node: Rule.Node & Part) {
      const name = nameOf(node) ?? "";
      if (name === "Suspense" && hasFallback(node)) {
        context.report({ node, messageId: "suspense" });
      }
      if (name === "Skeleton") context.report({ node, messageId: "skeleton" });
      if (!Outline.test(name) || OutlineFile.test(context.filename)) return;
      if (!isWaiting(node)) context.report({ node, messageId: "outline" });
    },
  }),
};
