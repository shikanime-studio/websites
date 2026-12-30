const letters = "/\\p{L}{2}/u";
// A message key has no capital at its start and no space in it.
const phrase = "/^\\p{Lu}.*\\p{Ll}|\\p{L}\\s/u";
const spoken =
  "/^(?:label|title|description|placeholder|alt|heading|body|aria-label|kicker|lede)$/";
const message = "Put visible words in src/i18n, in every language.";

/**
 * Refuses words written straight into a component, where only one language
 * would have them. For the ESLint config of an app that has `src/i18n`. A name
 * that is the same everywhere, such as "Instagram", goes in a constant.
 */
export const studioWordsLint: {
  name: string;
  files: string[];
  ignores: string[];
  rules: {
    "no-restricted-syntax": [
      "error",
      ...{ selector: string; message: string }[],
    ];
  };
} = {
  name: "studio/words",
  files: ["src/components/**/*.tsx", "src/routes/**/*.tsx"],
  ignores: ["**/*.spec.tsx"],
  rules: {
    "no-restricted-syntax": [
      "error",
      ...[
        `JSXText[value=${letters}]`,
        `JSXAttribute[name.name=${spoken}] > Literal[value=${letters}]`,
        `JSXAttribute[name.name=${spoken}] > JSXExpressionContainer > TemplateLiteral > TemplateElement[value.raw=${letters}]`,
        `JSXAttribute[name.name=${spoken}] > JSXExpressionContainer > ConditionalExpression > TemplateLiteral > TemplateElement[value.raw=${letters}]`,
        `JSXAttribute[name.name=${spoken}] > JSXExpressionContainer > ConditionalExpression > Literal[value=${letters}]`,
        `JSXElement > JSXExpressionContainer > ConditionalExpression > Literal[value=${letters}]`,
        `Property[key.name=${spoken}] > Literal[value=${phrase}]`,
        `Property[key.name=${spoken}] > ConditionalExpression > Literal[value=${phrase}]`,
      ].map((selector) => ({ selector, message })),
    ],
  },
};
