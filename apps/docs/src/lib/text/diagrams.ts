import type { HastPluginDefinition } from "satteri";
import { renderMermaidSVG } from "beautiful-mermaid";

/** Only names of our tokens, so a diagram follows the page to dark and back. */
const look = {
  bg: "var(--color-background-body)",
  fg: "var(--color-text-primary)",
  transparent: true,
  padding: 8,
};

/** Its small words are 11px, and nothing that is read may be below 12px. */
const enlarged = 1.2;
/** What doesn't fit gets this much smaller before it scrolls. */
const smallest = 0.7;

const styles = /<style>[\s\S]*?<\/style>\s*/;
const size = / width="([\d.]+)" height="([\d.]+)" style="/;
/** "None or many" on the left, which the drawer only knows mirrored. */
const manyOnTheLeft = /^(\s*[\w-]+\s+)\}o(?=--|\.\.)/gm;

/** What the drawer writes in a table of which only the name is known. */
const nothing = /<text[^>]*>\(no attributes\)<\/text>/g;

const pixels = (length: string, by: number) =>
  String(Math.round(Number(length) * by));

/** A diagram written in Mermaid, as the drawing that a page holds. */
export function drawDiagram(source: string): string {
  const drawn = renderMermaidSVG(source.replace(manyOnTheLeft, "$1o{"), look);
  const [measures, width = "", height = ""] = size.exec(drawn) ?? [];
  // It is "NaN" for what the drawer has no place for.
  if (!measures) throw new Error(`This diagram can't be drawn:\n${source}`);
  const svg = drawn
    // Its styles would count for the whole page, and load a typeface from
    // Google. Ours are in prose.css of packages/design.
    .replace(styles, "")
    .replaceAll(nothing, "")
    .replace(
      measures,
      ` width="${pixels(width, enlarged)}" height="${pixels(height, enlarged)}" style="min-width:${pixels(width, enlarged * smallest)}px;`,
    );
  // One that scrolls can be moved with the keyboard.
  return `<div class="diagram" role="group" aria-label="Diagram" tabindex="0">${svg}</div>`;
}

/** Draws the diagrams of a text, as a plugin of `Markdown.render`. */
export const diagrams: HastPluginDefinition = {
  name: "diagrams",
  element: {
    filter: ["pre"],
    visit(node, context) {
      const [code] = node.children;
      if (code?.type !== "element" || code.tagName !== "code") return undefined;
      const { className } = code.properties;
      if (!Array.isArray(className)) return undefined;
      if (!className.includes("language-mermaid")) return undefined;
      return { type: "raw", value: drawDiagram(context.textContent(code)) };
    },
  },
};
