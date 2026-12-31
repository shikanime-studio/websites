import { Effect, Schema } from "effect";

/** A line above a text that is more than a name with a number or words. */
export class NotPlain extends Schema.TaggedError<NotPlain>()("NotPlain", {
  line: Schema.String,
}) {}

/** A line of its own, or the first of a text that goes on below it. */
const field = /^([a-z][\w-]*):(?: +(\S.*))?$/i;
const further = /^ +(\S.*)$/;
const number = /^-?\d+(?:\.\d+)?$/;
/** What means something else in YAML, which editors and GitHub read it as. */
const special = /^[[\]{}>|"'&*!%@`#,?-]|: |:$| #|^(?:true|false|null|~)$/i;

/** Numbers in other ways than ours. */
const otherNumber =
  /^[-+]?(?:\.?\d[\d.]*(?:e[-+]?\d+)?|0x[\da-f]+|0o[0-7]+|\.inf|\.nan)$/i;

function valueOf(text: string): Effect.Effect<string | number, NotPlain> {
  if (number.test(text)) return Effect.succeed(Number(text));
  return text === "" || special.test(text) || otherNumber.test(text)
    ? Effect.fail(new NotPlain({ line: text }))
    : Effect.succeed(text);
}

/**
 * The fields above a text, each a number or words, which may go on over several
 * lines that are set in. Anything else that YAML knows is refused.
 */
export const readFields = Effect.fnUntraced(function* (written: string) {
  const fields = new Map<string, string[]>();
  let last: string[] | undefined;
  for (const line of written.split("\n")) {
    const [, more] = further.exec(line) ?? [];
    const [, name, first] = field.exec(line) ?? [];
    if (more !== undefined && last) last.push(more.trimEnd());
    else if (name !== undefined && !fields.has(name)) {
      last = first === undefined ? [] : [first.trimEnd()];
      fields.set(name, last);
    } else return yield* Effect.fail(new NotPlain({ line }));
  }
  const values = yield* Effect.forEach(fields, ([name, lines]) =>
    Effect.map(valueOf(lines.join(" ")), (value) => [name, value] as const),
  );
  return Object.fromEntries(values);
});
