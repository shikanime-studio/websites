import { Option, Schema } from "effect";

/** Something that went wrong, as it is listed and stored. */
export const TroubleSchema = Schema.Struct({
  /** When it was last, in milliseconds. */
  at: Schema.Finite,
  /** What Fade says of it, in English as in the code. */
  text: Schema.String,
  /** The class of the error, if there was one. */
  name: Schema.optionalKey(Schema.String),
  /** The error's own words. They can name a photo. */
  said: Schema.optionalKey(Schema.String),
  /** Where in the code it was, for what nobody expected. */
  where: Schema.optionalKey(Schema.String),
  /** How often it was, in a row. */
  times: Schema.Finite,
});
export type Trouble = typeof TroubleSchema.Type;

/** Errors in Effect have their tag as their name. */
export const nameOf = (error: unknown): string =>
  error instanceof Error ? error.name : "Unknown";

/** A line of a stack in Chrome, or in Firefox and Safari. */
const StackLine = /^\s*at |@/;
const CodePlace = /[\w.-]+\.[jt]sx?(?:\?[^:\s]*)?:\d+:\d+/;

/** What the dev server puts after the name of a file. */
const Version = /\?[^:]*/;

/** The name of an error in front of its message, if it has one. */
const Heading = /^(?:[^\n@]*: )?$/;

/**
 * Chrome puts the message above the stack, and it can say anything. Firefox and
 * Safari do not, so there the same words are a part of a place.
 */
function callsOf({ stack = "", message }: Error): string {
  const start = stack.indexOf(`${message}\n`);
  return start >= 0 && Heading.test(stack.slice(0, start))
    ? stack.slice(start + message.length)
    : stack;
}

/** The file and line on top of a stack, without its address. */
export function whereOf(error: Error): string | undefined {
  const line = callsOf(error)
    .split("\n")
    .find((line) => StackLine.test(line) && CodePlace.test(line));
  return line?.match(CodePlace)?.[0].replace(Version, "");
}

/** What goes with any error. */
const detailsOf = (error: unknown): Pick<Trouble, "name" | "said"> => {
  const said = error instanceof Error ? error.message : "";
  return { name: nameOf(error), ...(said && { said }) };
};

const LastColon = /:\s*$/;

/** What was logged: words of Fade's own first, and mostly an error after. */
export function troubleOf(message: unknown, at: number): Trouble {
  const [text, error]: readonly unknown[] = Array.isArray(message)
    ? message
    : [message];
  const isText = typeof text === "string";
  const cause = isText ? error : text;
  return {
    ...{ at, times: 1 },
    text: isText ? text.replace(LastColon, "") : "Something went wrong",
    ...(typeof cause === "string"
      ? { said: cause }
      : cause !== undefined && detailsOf(cause)),
  };
}

/** What nothing in Fade was ready for. */
export function uncaught(error: unknown, at: number): Trouble {
  const where = error instanceof Error ? whereOf(error) : undefined;
  return {
    ...{ at, times: 1, text: "Fade did not expect this" },
    ...detailsOf(error),
    ...(where !== undefined && { where }),
  };
}

const isSame = (a: Trouble, b: Trouble): boolean =>
  a.text === b.text &&
  a.name === b.name &&
  a.said === b.said &&
  a.where === b.where;

/** Older ones are forgotten, as one that repeats can go on for hours. */
export const MostTroubles = 50;

/** The last one first. The same again is counted, not listed twice. */
export function withTrouble(
  troubles: readonly Trouble[],
  next: Trouble,
): readonly Trouble[] {
  const [last, ...rest] = troubles;
  if (last && isSame(last, next)) {
    return [{ ...next, times: last.times + next.times }, ...rest];
  }
  return [next, ...troubles].slice(0, MostTroubles);
}

const Stored = Schema.fromJsonString(Schema.Array(TroubleSchema));

export const encodeTroubles = Schema.encodeSync(Stored);

/** Nothing, for what cannot be read. */
export const decodeTroubles = (text: string | null): readonly Trouble[] =>
  Option.getOrElse(Schema.decodeUnknownOption(Stored)(text), () => []);
