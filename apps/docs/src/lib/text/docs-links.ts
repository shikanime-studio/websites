import type { MdastPluginDefinition } from "satteri";
import { resolveLink } from "../addresses";

const file = /\/(?:apps\/docs\/docs|packages)\/.+\.md$/;

/** Turns the links between pages into addresses. */
export const docsLinks: MdastPluginDefinition = {
  name: "docs-links",
  link(node, context) {
    const from = file.exec(context.fileURL?.pathname ?? "")?.[0];
    if (from) context.setField(node, "url", resolveLink(from, node.url));
  },
};
