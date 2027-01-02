import type { Heading, Passage } from "./markdown";

const Title = /<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/g;
/** What stands within a line, and doesn't part two words. */
const Inline =
  /^<\/?(?:a|abbr|b|code|del|em|i|ins|kbd|mark|s|span|strong|sub|sup)\b/;
const EntryEnd = /^<\/(?:li|p|td|th)>/;
const FullStop = /[.:;!?。！？·]$/;
const LastDot = / ·$/;
const Mark = /(<[^>]*>)/;
const Blanks = /\s+/g;
const Entity = /&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi;
const Named: Readonly<Record<string, string>> = {
  ...{ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0" },
};

const written = (text: string): string =>
  text.replaceAll(
    Entity,
    (
      entity,
      hex: string | undefined,
      decimal: string | undefined,
      name = "",
    ) => {
      if (hex !== undefined)
        return String.fromCodePoint(Number.parseInt(hex, 16));
      if (decimal !== undefined) return String.fromCodePoint(Number(decimal));
      return Named[name] ?? entity;
    },
  );

/** What parts the words before a mark from those after it. */
function gapAt(mark: string, before: string): string {
  if (Inline.test(mark)) return "";
  const said = before.trimEnd();
  return EntryEnd.test(mark) && said !== "" && !FullStop.test(said)
    ? " · "
    : " ";
}

/** Reads the marks in one pass, so that no two halves can make a new one. */
const withoutMarks = (html: string): string =>
  html
    .split(Mark)
    .reduce(
      (text, piece, index) =>
        text + (index % 2 === 0 ? piece : gapAt(piece, text)),
      "",
    );

const plainOf = (html: string): string =>
  written(withoutMarks(html))
    .replaceAll(Blanks, " ")
    .trim()
    .replace(LastDot, "");

const Code =
  /<pre><code(?: class="language-([^"\s]+)[^"]*")?[^>]*>[\s\S]*?<\/code><\/pre>/g;

/** What a page says under each of its titles. */
export function passagesIn(
  html: string,
  headings: readonly Heading[],
  drawn: readonly string[],
): readonly Passage[] {
  const said = html.replaceAll(Code, (code, language: string | undefined) =>
    language !== undefined && drawn.includes(language) ? "" : code,
  );
  const [before = "", ...texts] = said.split(Title).map(plainOf);
  const under = headings.map(({ id, text }, index) => ({
    ...{ id, title: text, text: texts[index] ?? "" },
  }));
  return before === ""
    ? under
    : [{ id: undefined, title: "", text: before }, ...under];
}
