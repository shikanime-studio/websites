import type { MdastPluginDefinition } from "satteri";

/** The address of another page, from the one that is open. */
export type WayTo = (page: string) => string;

/** From `/legal/terms` to `/legal/privacy`, as in every app. */
export const besideIt: WayTo = (page) => `./${page}`;

const file = /^\.\/([\w-]+)\.md(#.*)?$/;

/** The address of the page in another file, from the page of this one. */
export const pageOfFile = (url: string, wayTo: WayTo): string =>
  url.replace(file, (_, page: string, hash = "") => `${wayTo(page)}${hash}`);

// Han, then the marks and kana, of which some belong to no script.
const wide = "[\\p{sc=Han}\\u3000-\\u30FF\\uFF00-\\uFFEF]";
const wrapped = new RegExp(`(?<=${wide})\\n(?=${wide})`, "gu");

/** Japanese has no blanks, so a line that goes on in the next takes none. */
export const joinLines = (text: string): string => text.replace(wrapped, "");

/** Leads from one legal page to another, and puts Japanese lines together. */
export const legalMarkdown = (wayTo: WayTo): MdastPluginDefinition => ({
  name: "legal-markdown",
  link(node, context) {
    context.setField(node, "url", pageOfFile(node.url, wayTo));
  },
  text(node, context) {
    context.setField(node, "value", joinLines(node.value));
  },
});
