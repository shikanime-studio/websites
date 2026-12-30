/** How much room an example gets: what it needs, a phone, or some for a menu. */
export type Frame = "fit" | "phone" | "tall";

export type Block =
  | { kind: "text"; html: string }
  | { kind: "example"; name: string; frame: Frame }
  | { kind: "props"; name: string };

const block =
  /<pre[^>]*><code class="language-(example|props)">([^<]*)<\/code><\/pre>/g;
const blanks = /\s+/;

const frames: readonly Frame[] = ["fit", "phone", "tall"];

function blockOf(kind: string, words: string): Block {
  const [name = "", size = "fit", ...more] = words.trim().split(blanks);
  if (kind === "props" && size === "fit") return { kind: "props", name };
  const frame = frames.find((known) => known === size);
  if (kind === "example" && frame && more.length === 0) {
    return { kind: "example", name, frame };
  }
  throw new Error(`There is no block like "${kind}: ${words.trim()}"`);
}

/**
 * A page in parts: its text, and between it the examples and tables of options
 * that it asks for with a piece of code in the language `example` or `props`.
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
