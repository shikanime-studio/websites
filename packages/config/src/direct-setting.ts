import type { Rule } from "eslint";

/** What Vite and Astro themselves say about a build. It is no setting. */
const OfBuild = "/^(DEV|PROD|SSR|MODE|BASE_URL|SITE)$/";
/** The `env` of a Worker also holds its database and the like. */
const OfWorker = "/(SECRET|TOKEN|CLIENT_ID|OWNERS)$/";

/** Refuses to read a setting where it is used, unchecked. */
export const directSetting: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      direct:
        "Read it with Config, in src/lib/config.ts or src/lib/secrets.ts. See “Settings and secrets” in AGENTS.md.",
    },
  },
  create: (context) => {
    const refuse = (node: Rule.Node) => {
      context.report({ node, messageId: "direct" });
    };
    return {
      [`MemberExpression[object.object.type='MetaProperty'][object.property.name='env']:not([property.name=${OfBuild}])`]:
        refuse,
      [`MemberExpression[object.name='env'][property.name=${OfWorker}]`]:
        refuse,
      "MemberExpression[object.name='process'][property.name='env']": refuse,
    };
  },
};
