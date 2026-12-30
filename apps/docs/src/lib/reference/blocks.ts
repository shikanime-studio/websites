/** How much room an example gets: what it needs, a phone, or some for a menu. */
export type Frame = "fit" | "phone" | "tall";

export type Block =
  | { kind: "text"; html: string }
  | { kind: "example"; name: string; frame: Frame }
  | { kind: "props"; name: string }
  | { kind: "drawing"; name: string };

const block =
  /<pre[^>]*><code class="language-(example|props|drawing)">([^<]*)<\/code><\/pre>/g;
const blanks = /\s+/;

const frames: readonly Frame[] = ["fit", "phone", "tall"];

function blockOf(kind: string, words: string): Block {
  const [name = "", size = "fit", ...more] = words.trim().split(blanks);
  const isAlone = size === "fit" && more.length === 0;
  if (kind === "props" && isAlone) return { kind, name };
  if (kind === "drawing" && isAlone) return { kind, name };
  const frame = frames.find((known) => known === size);
  if (kind === "example" && frame && more.length === 0) {
    return { kind: "example", name, frame };
  }
  throw new Error(`There is no block like "${kind}: ${words.trim()}"`);
}

/**
 * A page in parts: its text, and between it the examples, tables of options and
 * drawings that it asks for with a piece of code in the language `example`,
 * `props` or `drawing`.
 */
export function blocksOf(html: string): Block[] {
  const parts: Block[] = [];
  let read = 0;
  for (const match of html.matchAll(block)) {
    const [whole, kind = "", words = ""] = match;
    parts.push({ kind: "text", html: html.slice(read, match.index) });
    parts.push(blockOf(kind, words));
    read = match.index + whole.length;
  }
  parts.push({ kind: "text", html: html.slice(read) });
  return parts.filter((part) => part.kind !== "text" || part.html.trim());
}
