import type { Rule } from "eslint";

/** As much of the tree as the rule looks at, which JSX is not a type of. */
interface Named {
  type: string;
  name?: object;
  key?: object;
}

const nameOf = ({ name, key }: Named) => {
  const named = name ?? key;
  return named && "name" in named ? named.name : undefined;
};

const has = (parts: readonly Named[], wanted: string) =>
  parts.some((part) => nameOf(part) === wanted);

/** What needs no tooltip of its own, as it takes one from its label. */
const WithBubble = "StudioIconButton";

/**
 * Refuses a button of Astryx that shows an icon alone, and does not say in a
 * tooltip what it does.
 */
export const iconTooltip: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      missing:
        "Use StudioIconButton of @shikanime-studio/design, or give it a tooltip: an icon alone does not say what it does.",
    },
  },
  create: (context) => ({
    JSXOpeningElement(node: Rule.Node & Named & { attributes: Named[] }) {
      const element = nameOf(node);
      if (element === WithBubble) return;
      const isIcon =
        element === "IconButton" || has(node.attributes, "isIconOnly");
      if (isIcon && !has(node.attributes, "tooltip"))
        context.report({ node, messageId: "missing" });
    },
    // The key of a menu, which is given as an object. A spread may have it.
    ObjectExpression(node) {
      const parts: readonly Named[] = node.properties;
      if (!has(parts, "isIconOnly") || has(parts, "tooltip")) return;
      if (parts.some(({ type }) => type === "SpreadElement")) return;
      context.report({ node, messageId: "missing" });
    },
  }),
};
