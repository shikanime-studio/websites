// Han, then the marks and kana, of which some belong to no script.
const wide = "[\\p{sc=Han}\\u3000-\\u30FF\\uFF00-\\uFFEF]";
const wrapped = new RegExp(`(?<=${wide})\\n(?=${wide})`, "gu");

/** Japanese has no blanks, so a line that goes on in the next takes none. */
export const joinLines = (text: string): string => text.replace(wrapped, "");

const mark = "</?(?:a|em|strong)(?: [^>]*)?>";
const marked = new RegExp(
  `(?<=${wide})((?:${mark})*)\\n((?:${mark})*)(?=${wide})`,
  "gu",
);

/** The same in HTML, where a line ends or begins at a link or a bold word. */
export const joinMarkedLines = (html: string): string =>
  html.replace(marked, (all: string, before: string, after: string) =>
    before + after === "" ? all : before + after,
  );
