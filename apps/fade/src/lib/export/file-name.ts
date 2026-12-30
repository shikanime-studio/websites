/** Names of exported files, from a pattern that someone writes. */

/** What is put in the place of each word in braces. */
export interface Naming {
  /** What the photo is called, without its extension. */
  readonly name: string;
  /** Which one it is among those that are exported together, from 1. */
  readonly number: number;
  readonly of: number;
  /** The day of the export. */
  readonly day: Date;
}

export const UsualPattern = "{name}";

/** That system refuses these in names, or takes them for folders. */
// eslint-disable-next-line no-control-regex
const Refused = /[\\/:*?"<>|\u0000-\u001F]/g;

/** What tells one photo from the next. */
const Telling = /\{(?:name|number)\}/;
const Word = /\{[a-z]+\}/g;
/** A name that starts or ends with these is hidden, or refused. */
const Edges = /^[.\s]+|[.\s]+$/g;

const two = (value: number) => String(value).padStart(2, "0");

const words: Readonly<Record<string, (naming: Naming) => string>> = {
  "{name}": ({ name }) => name,
  // As long as the last one, so that they are sorted as they were.
  "{number}": ({ number, of }) =>
    String(number).padStart(String(of).length, "0"),
  "{date}": ({ day }) =>
    `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`,
};

/** What the file is called, without its extension. */
export function fileNameOf(pattern: string, naming: Naming): string {
  // The photo has that name already, whatever is in it.
  if (pattern === UsualPattern) return naming.name;
  // Files with one name between them would replace each other.
  const isShared = naming.of > 1 && !Telling.test(pattern);
  const whole = isShared ? `${pattern}-{number}` : pattern;
  const filled = whole.replace(Word, (word) => words[word]?.(naming) ?? word);
  const name = filled.replace(Refused, "-").replace(Edges, "");
  return name || naming.name || "photo";
}
