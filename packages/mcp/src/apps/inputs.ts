import { Schema } from "effect";

/** What the inputs of tools are made of, in more than one app. */

/** What an app lets assistants ask, for the program and for the page. */
export interface ToolDefinition {
  /** Whether it changes something, and is only for who may edit. */
  readonly edits: boolean;
  readonly title: string;
  readonly description: string;
  /** One that can be read without asking anything else. */
  readonly input: Schema.Struct<Schema.Struct.Fields> & {
    readonly DecodingServices: never;
  };
}

export const whole = (minimum: number, maximum: number, description: string) =>
  Schema.Int.check(Schema.isBetween({ minimum, maximum })).annotate({
    description,
  });
