import { Option, Schema } from "effect";

/**
 * Which effect another one was made from. It is a line of the code itself, so
 * that it goes wherever the code goes: to a drive, a file, or the marketplace.
 */

export interface Credit {
  readonly name: string;
  readonly author?: string | undefined;
}

/** A name can have anything in it, so it is written as a text of code. */
const Quoted = Schema.fromJsonString(Schema.String);
const readQuoted = Schema.decodeUnknownOption(Quoted);

/** These end a line of code, and JSON lets them stand. */
const LineEnds = /[\u2028\u2029]/g;
const quote = (text: string): string =>
  Schema.encodeSync(Quoted)(text).replace(LineEnds, " ");

const Text = String.raw`"(?:[^"\\]|\\.)*"`;

const Line = new RegExp(
  `^// Made from (${Text})(?: by (${Text}))?(?:\n|$)`,
  "m",
);

/** The code with this line at its top, in place of an older one. */
export const withCredit = (
  source: string,
  { name, author }: Credit,
): string => {
  const by = author === undefined ? "" : ` by ${quote(author)}`;
  return `// Made from ${quote(name)}${by}\n${source.replace(Line, "")}`;
};

export const creditIn = (source: string): Credit | undefined => {
  const [, from, by] = Line.exec(source) ?? [];
  return Option.getOrUndefined(
    Option.map(readQuoted(from), (name) => ({
      name,
      ...Option.match(readQuoted(by), {
        onNone: () => ({}),
        onSome: (author) => ({ author }),
      }),
    })),
  );
};
