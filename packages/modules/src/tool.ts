import { Schema } from "effect";
import { Name, Words } from "./internal/words";

/**
 * What a module can do for an assistant. It says what each tool takes, so the
 * app can tell that to a model, and check what comes back.
 */

const MostTools = 10;
const MostFields = 10;
const MostChoices = 30;
const LongestText = 2000;

const hint = { hint: Schema.optionalKey(Words(300)) };

/** One thing that a tool is given. */
export const Field = Schema.Union([
  Schema.Struct({ ...hint, min: Schema.Finite, max: Schema.Finite }).check(
    Schema.makeFilter(({ min, max }) => min < max || "min must be below max"),
  ),
  Schema.Struct({
    ...hint,
    choices: Schema.NonEmptyArray(Words(60)).check(
      Schema.isMaxLength(MostChoices),
    ),
  }),
  Schema.Struct({
    ...hint,
    /** The most characters that it has. */
    text: Schema.Int.check(
      Schema.isBetween({ minimum: 1, maximum: LongestText }),
    ),
  }),
  /** Yes or no. */
  Schema.Struct({ ...hint, flag: Schema.Literal(true) }),
]);
export type Field = typeof Field.Type;

/** As models take them: small letters, digits and `_`. */
const ToolName = Schema.String.check(
  Schema.isPattern(/^[a-z][a-z0-9_]{0,39}$/),
);

const isName = Schema.is(Name);

export const Tool = Schema.Struct({
  name: ToolName,
  /** What it does, for the assistant to choose by. */
  hint: Words(300),
  takes: Schema.Record(Schema.String, Field).check(
    Schema.isMaxProperties(MostFields),
    // As the key of a record, a wrong name would only be left out.
    Schema.makeFilter(
      (takes) => Object.keys(takes).every(isName) || "a field has no fit name",
    ),
  ),
});
export type Tool = typeof Tool.Type;

export const Tools = Schema.Array(Tool).check(
  Schema.isMaxLength(MostTools),
  Schema.makeFilter(
    (tools) =>
      new Set(tools.map(({ name }) => name)).size === tools.length ||
      "two tools share a name",
  ),
);

/** What a tool is called with, once it was checked. */
export const Input = Schema.Record(
  Schema.String,
  Schema.Union([Schema.Finite, Schema.String, Schema.Boolean]),
);
export type Input = typeof Input.Type;
type Given = Schema.Codec<Input[string], unknown>;

const bare = (field: Field): Given => {
  if ("min" in field) {
    const { min: minimum, max: maximum } = field;
    return Schema.Finite.check(Schema.isBetween({ minimum, maximum }));
  }
  if ("choices" in field) return Schema.Literals(field.choices);
  if ("text" in field) {
    return Schema.String.check(Schema.isMaxLength(field.text));
  }
  return Schema.Boolean;
};

const givenFor = (field: Field): Given =>
  field.hint === undefined
    ? bare(field)
    : bare(field).annotate({ description: field.hint });

/** What the tool takes, as a schema to check an input with. */
export const inputOf = ({ takes }: Tool): Schema.Codec<Input, unknown> => {
  const fields: Record<string, Given> = {};
  for (const [name, field] of Object.entries(takes)) {
    fields[name] = givenFor(field);
  }
  return Schema.Struct(fields);
};
