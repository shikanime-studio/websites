import type { Tool } from "./tool";
import { Effect, Option, Schema } from "effect";
import { Refused } from "./tool";

/** As long as agentskills.io lets them be. */
export const longestName = 64;
export const longestDescription = 1024;

/**
 * Something that a model can read up on when it needs it. It is told the name and
 * the description of each skill, and gets the instructions once it asks for them,
 * so that many skills take little room.
 */
export const Skill = Schema.Struct({
  /** Small letters, digits and single hyphens, as agentskills.io has it. */
  name: Schema.String.check(
    Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    Schema.isMaxLength(longestName),
  ),
  /** What it does, and when to use it. */
  description: Schema.String.check(
    Schema.isPattern(/\S/),
    Schema.isMaxLength(longestDescription),
  ),
  instructions: Schema.String.check(Schema.isPattern(/\S/)),
});
export type Skill = typeof Skill.Type;

/** What the model calls to read one. */
export const toolName = "use_skill";

const Head = /^\uFEFF?---[^\S\n]*\r?\n([\s\S]*?)\r?\n---[^\S\n]*(?:\r?\n|$)/;
const Field = /^([\w-]+):[^\S\n]*(.*)$/;
const Quoted = /^(["'])(.*)\1$/;
const Block = /^[>|][+-]?$/;
const Escaped = /\\(["\\])/g;
const LineEnd = /\r?\n/;
const GoesOn = /^\s+\S/;

const unquoted = (value: string): string => {
  const [, quote, inside] = Quoted.exec(value) ?? [];
  if (inside === undefined) return value;
  return quote === "'"
    ? inside.replaceAll("''", "'")
    : inside.replaceAll(Escaped, "$1");
};

/** The fields of the head that are a line of text, or one that goes on below. */
function fieldsOf(head: string): ReadonlyMap<string, string> {
  const fields = new Map<string, string>();
  let last = "";
  for (const line of head.split(LineEnd)) {
    const [, name, value = ""] = Field.exec(line) ?? [];
    if (name !== undefined) {
      last = name;
      fields.set(name, Block.test(value.trim()) ? "" : value.trim());
    } else if (GoesOn.test(line)) {
      fields.set(last, `${fields.get(last) ?? ""} ${line.trim()}`.trim());
    }
  }
  return fields;
}

const decode = Schema.decodeUnknownOption(Skill);

/** Reads a file SKILL.md, or gives nothing when it isn't one. */
export const read = (text: string): Option.Option<Skill> => {
  const head = Head.exec(text);
  if (!head) return Option.none();
  const fields = fieldsOf(head[1] ?? "");
  return decode({
    name: unquoted(fields.get("name") ?? ""),
    description: unquoted(fields.get("description") ?? ""),
    instructions: text.slice(head[0].length).trim(),
  });
};

/** What the model is told of them from the start. Nothing when there are none. */
export const told = (skills: ReadonlyArray<Skill>): string =>
  skills.length === 0
    ? ""
    : [
        `When one of these skills fits what is asked, read it with ${toolName} before you begin:`,
        ...skills.map(({ name, description }) => `- ${name}: ${description}`),
      ].join("\n");

const readInput = Schema.decodeUnknownEffect(
  Schema.Struct({ name: Schema.String }),
);

/** Gives the model the instructions of the skill that it names. */
export const tool = (skills: ReadonlyArray<Skill>): Tool => ({
  name: toolName,
  description: "Gives you the instructions of a skill.",
  inputSchema: {
    type: "object",
    properties: {
      name: { type: "string", enum: skills.map(({ name }) => name) },
    },
    required: ["name"],
    additionalProperties: false,
  },
  run: (input) =>
    readInput(input).pipe(
      Effect.mapError(({ message }) => new Refused({ message })),
      Effect.flatMap(({ name }) => {
        const skill = skills.find((one) => one.name === name);
        return skill
          ? Effect.succeed(skill.instructions)
          : Effect.fail(
              new Refused({ message: `There is no skill "${name}".` }),
            );
      }),
    ),
});
