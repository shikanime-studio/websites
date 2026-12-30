import type { Rule } from "eslint";

/** As much of the tree as the rule looks at, which JSX is not a type of. */
interface Part {
  type: string;
  name?: Part | string;
  value?: Part | string | null;
  expression?: Part;
  callee?: Part;
  expressions?: Part[];
  quasis?: { value: { raw: string } }[];
  attributes?: Part[];
  children?: Part[];
  openingElement?: Part;
}

/** What marks itself, and the marker for what has a look of its own. */
const Marked = new Set([
  "StudioLeavingButton",
  "StudioLeavingLink",
  "StudioSettingWay",
]);
const Marker = "StudioLeaving";

const site = /^https?:/;
/** How the apps call the address of another one: `FADE_SITE`. */
const siteName = /_SITE$/;

const nameOf = ({ name }: Part): string | undefined =>
  typeof name === "object" ? nameOf(name) : name;

const attribute = (element: Part, wanted: string) =>
  element.attributes?.find((each) => nameOf(each) === wanted);

/** Whether the value of an `href` is another site, as far as it is written. */
function leaves(value: Part | undefined): boolean {
  switch (value?.type) {
    case "Literal":
      return typeof value.value === "string" && site.test(value.value);
    case "JSXExpressionContainer":
      return leaves(value.expression);
    case "Identifier":
      return siteName.test(nameOf(value) ?? "");
    case "TemplateLiteral":
      return (
        site.test(value.quasis?.[0]?.value.raw ?? "") ||
        (value.quasis?.[0]?.value.raw === "" && leaves(value.expressions?.[0]))
      );
    default:
      return false;
  }
}

const partOf = (value: Part["value"]) =>
  typeof value === "object" && value !== null ? value : undefined;

const isNewTab = (element: Part) =>
  partOf(attribute(element, "target")?.value)?.value === "_blank";

const holdsMarker = ({ openingElement, children = [] }: Part): boolean =>
  (openingElement && nameOf(openingElement) === Marker) === true ||
  children.some(holdsMarker);

/**
 * Refuses a link that leaves the app and does not say so. It sees an address
 * that is written out, that of another app, and a link that opens a tab.
 */
export const leavingMarker: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      missing:
        "This leaves the app: use StudioLeavingButton or StudioLeavingLink of @shikanime-studio/design, or put StudioLeaving in it.",
    },
  },
  create: (context) => ({
    JSXElement(node: Rule.Node & Part) {
      const element = node.openingElement;
      if (!element) return;
      const name = nameOf(element) ?? "";
      if (Marked.has(name) || name === Marker) return;
      const isLeaving =
        attribute(element, "isExternalLink") !== undefined ||
        isNewTab(element) ||
        leaves(partOf(attribute(element, "href")?.value));
      if (isLeaving && !holdsMarker(node))
        context.report({ node, messageId: "missing" });
    },
  }),
};
