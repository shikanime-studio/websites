import type { Rule } from "eslint";
import type { Part } from "./tree";

/** The code of a part, as it is written. */
type Text = (part: Part | undefined) => string;

/** Something we don't write, and what to write in its place. */
export interface Refused {
  /** What is refused, as a selector of ESLint. */
  readonly at: string | readonly string[];
  readonly message: string;
  /** What a selector can't say. Without it, all that is found is refused. */
  readonly when?: (node: Rule.Node, text: Text) => boolean;
}

/** The rule that refuses it. */
export const refusing = ({ at, message, when }: Refused): Rule.RuleModule => ({
  meta: { type: "suggestion", schema: [], messages: { refused: message } },
  create: (context) => {
    const text: Text = (part) =>
      part?.range ? context.sourceCode.text.slice(...part.range) : "";
    return {
      [[at].flat().join(", ")]: (node: Rule.Node) => {
        if (when?.(node, text) ?? true)
          context.report({ node, messageId: "refused" });
      },
    };
  },
});
