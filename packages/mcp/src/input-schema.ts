import type { ToolDefinition } from "./apps/inputs";
import { Record, Schema } from "effect";

/** What goes into a tool, as a JSON Schema, for whoever tells a model of it. */

const readProperties = Schema.decodeUnknownSync(
  Schema.Record(Schema.String, Schema.Record(Schema.String, Schema.Unknown)),
);

const jsonSchemaOf = (input: Schema.Constraint) => {
  const { schema, definitions } = Schema.toJsonSchemaDocument(input);
  return Object.keys(definitions).length === 0
    ? schema
    : { ...schema, $defs: definitions };
};

/**
 * `items` says what is in a list whose entries only the app itself understands.
 * Without fields, a schema also takes a list, which is no input for a tool.
 */
export function inputSchemaOf(
  { input }: ToolDefinition,
  items: Readonly<Record<string, object>> = {},
) {
  if (Object.keys(input.fields).length === 0) {
    return { type: "object", additionalProperties: false };
  }
  const { properties: fields, ...schema } = jsonSchemaOf(input);
  const properties = Record.map(readProperties(fields), (property, name) => {
    const own = items[name];
    return own ? { ...property, items: own } : property;
  });
  return { ...schema, properties };
}
