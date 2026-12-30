import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import { resolveLink } from "./addresses";

type Plugin = NonNullable<SatteriProcessorOptions["mdastPlugins"]>[number];

const file = /\/(?:apps\/docs\/docs|packages)\/.+\.md$/;
const blanks = /\s+/g;

/** Turns the links between pages into addresses. */
export const docsLinks: Plugin = {
  name: "docs-links",
  link(node, context) {
    const from = file.exec(context.fileURL?.pathname ?? "")?.[0];
    if (from) context.setField(node, "url", resolveLink(from, node.url));
  },
};

/** Keeps the first paragraph, for search engines and previews of a link. */
export const docsSummary: Plugin = () => {
  let found = false;
  return {
    name: "docs-summary",
    paragraph(node, context) {
      if (found) return;
      found = true;
      const { astro } = context.data;
      if (astro) {
        const summary = context.textContent(node).replaceAll(blanks, " ");
        Object.assign(astro.frontmatter, { summary });
      }
    },
  };
};
