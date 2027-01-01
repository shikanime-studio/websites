import type { MdastPluginDefinition } from "satteri";

/** The address of another page, from the one that is open. */
export type WayTo = (page: string) => string;

/** From `/legal/terms` to `/legal/privacy`, as in every app. */
export const besideIt: WayTo = (page) => `./${page}`;

const file = /^\.\/([\w-]+)\.md(#.*)?$/;

/** The address of the page in another file, from the page of this one. */
export const pageOfFile = (url: string, wayTo: WayTo): string =>
  url.replace(file, (_, page: string, hash = "") => `${wayTo(page)}${hash}`);

/** Leads from one legal page to another. */
export const legalMarkdown = (wayTo: WayTo): MdastPluginDefinition => ({
  name: "legal-markdown",
  link(node, context) {
    context.setField(node, "url", pageOfFile(node.url, wayTo));
  },
});
