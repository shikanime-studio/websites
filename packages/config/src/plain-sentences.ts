/** A paragraph without marks, which a page shows as it is written. */
const plain = /^[A-Z][A-Za-z ,.\n]{40,}$/;
const anyBlank = /\s+/;
/** So that hardly any other page says the same. */
const [atLeast, atMost] = [6, 7];

/** How each plain sentence of a Markdown file begins, to search for. */
export const plainSentences = (text: string): readonly string[] =>
  text
    .split("\n\n")
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => plain.test(paragraph))
    .flatMap((paragraph) => paragraph.split("."))
    .map((sentence) => sentence.trim().split(anyBlank).slice(0, atMost))
    .filter((words) => words.length >= atLeast)
    .map((words) => words.join(" "));
