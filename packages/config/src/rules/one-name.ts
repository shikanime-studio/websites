import type { Rule, Scope } from "eslint";

/** Whether it is the same all along, from where it is made. */
const isSteady = ({ defs, references }: Scope.Variable) =>
  defs.length > 0 && references.every((one) => !one.isWrite() || one.init);

/** The variable that a name stands for there, or in a scope around it. */
function found(scope: Scope.Scope | null, name: string) {
  for (let at = scope; at; at = at.upper) {
    const variable = at.set.get(name);
    if (variable) return variable;
  }
  return undefined;
}

/**
 * What has a name keeps that one: `const a = b` only makes people look up what
 * `a` is. A copy of what changes, or one with a type of its own, does something
 * and stays.
 */
export const oneName: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      refused: "Use `{{first}}` itself: `{{second}}` is only another name.",
    },
  },
  create: (context) => ({
    VariableDeclarator(node) {
      const { id, init } = node;
      if (id.type !== "Identifier" || init?.type !== "Identifier") return;
      if ("typeAnnotation" in id && id.typeAnnotation) return;
      const first = found(context.sourceCode.getScope(node), init.name);
      const [second] = context.sourceCode.getDeclaredVariables(node);
      if (!first || !second || !isSteady(first) || !isSteady(second)) return;
      context.report({
        node,
        messageId: "refused",
        data: { first: init.name, second: id.name },
      });
    },
  }),
};
