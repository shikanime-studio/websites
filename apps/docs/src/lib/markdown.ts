import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import { resolveLink } from "./addresses";

type Plugin = NonNullable<SatteriProcessorOptions["mdastPlugins"]>[number];

const file = /\/docs\/docs\/(.+)\.md$/;
const blanks = /\s+/g;

/** The id of the page in a file of `docs/`. */
const idOf = (url: URL | undefined): string | undefined =>
  file.exec(url?.pathname ?? "")?.[1];

/** Turns the links between pages into addresses. */
export const docsLinks: Plugin = {
  name: "docs-links",
  link(node, context) {
    const id = idOf(context.fileURL);
    if (id) context.setField(node, "url", resolveLink(id, node.url));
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
