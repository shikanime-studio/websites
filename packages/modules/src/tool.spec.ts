import type { Input, Tool as ToolType } from "./tool";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Field, inputOf, Tool, Tools } from "./tool";

const words = fc.stringMatching(/^[a-z]{1,20}$/);
const name = words.filter((text) => !(text in {}));

/** Any field, with a value that it takes and one that it does not. */
const anyField = fc.oneof(
  fc.integer({ min: -9, max: 9 }).chain((min) =>
    fc.integer({ min: min + 1, max: 20 }).chain((max) =>
      fc.record({
        field: fc.constant<Field>({ min, max }),
        right: fc.integer({ min, max }),
        wrong: fc.constantFrom<unknown>(min - 1, max + 1, String(min)),
      }),
    ),
  ),
  fc.uniqueArray(words, { minLength: 1, maxLength: 9 }).chain((all) => {
    const [first = "", ...rest] = all;
    return fc.record({
      field: fc.constant<Field>({ choices: [first, ...rest] }),
      right: fc.constantFrom(...all),
      wrong: fc.constantFrom<unknown>(all.join("-").concat("-"), 1),
    });
  }),
  words.map((text) => ({
    field: { text: text.length } satisfies Field,
    right: text,
    wrong: `${text}!`,
  })),
  fc.boolean().map((right) => ({
    field: { flag: true } satisfies Field,
    ...{ right, wrong: "yes" },
  })),
);

const anyTakes = fc.dictionary(name, anyField, {
  ...{ minKeys: 1, maxKeys: 10 },
});

const toolWith = (takes: Record<string, { field: Field }>): ToolType => ({
  ...{ name: "do_it", hint: "Does it" },
  takes: Object.fromEntries(
    Object.entries(takes).map(([key, { field }]) => [key, field]),
  ),
});

const isTaken = (tool: ToolType, input: unknown) =>
  Schema.is(inputOf(tool))(input);

describe("a tool of a module", () => {
  it("takes what it says, and nothing else", async () => {
    await fc.assert(
      fc.property(anyTakes, fc.nat(), (takes, at) => {
        const tool = toolWith(takes);
        expect(Schema.is(Tool)(tool)).toBe(true);
        const right: Input = Object.fromEntries(
          Object.entries(takes).map(([key, field]) => [key, field.right]),
        );
        expect(isTaken(tool, right)).toBe(true);
        const keys = Object.keys(takes);
        const key = keys[at % keys.length] ?? "";
        const { [key]: _, ...without } = right;
        expect(isTaken(tool, without)).toBe(false);
        expect(isTaken(tool, { ...right, [key]: takes[key]?.wrong })).toBe(
          false,
        );
      }),
    );
  });

  it("is told to a model as JSON Schema", async () => {
    await fc.assert(
      fc.property(anyTakes, (takes) => {
        const { schema } = Schema.toJsonSchemaDocument(
          inputOf(toolWith(takes)),
        );
        expect(schema).toMatchObject({
          type: "object",
          required: Object.keys(takes),
        });
      }),
    );
  });

  it("has a name of its own", () => {
    const tool = toolWith({});
    expect(Schema.is(Tools)([tool, tool])).toBe(false);
    expect(Schema.is(Tools)([tool, { ...tool, name: "other" }])).toBe(true);
    for (const wrong of ["", "Do", "do-it", "do it", "a".repeat(41)]) {
      expect(Schema.is(Tool)({ ...tool, name: wrong })).toBe(false);
    }
  });

  it("is refused with a field that says nothing", () => {
    for (const wrong of [
      {},
      { min: 1, max: 1 },
      { choices: [] },
      { text: 0 },
    ]) {
      expect(Schema.is(Field)(wrong)).toBe(false);
    }
    const constructor = { flag: true };
    const tool = { ...toolWith({}), takes: { constructor } };
    expect(Schema.is(Tool)(tool)).toBe(false);
  });
});
