import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { answering, cannot } from "./answers";

const input = Schema.Struct({ id: Schema.String });
const described = { title: "", description: "", input };
const tools = {
  look: { ...described, edits: false },
  change: { ...described, edits: true },
};

const answer = answering("App", tools, {
  look: ({ id }) => Effect.succeed({ value: { id } }),
  change: ({ id }) =>
    id === "broken" ? Effect.die("oh") : Effect.fail(cannot(`No ${id}`)),
});

const ask = (tool: string, given: unknown, canEdit: boolean) =>
  Effect.runPromise(answer({ tool, input: given, by: "me" }, canEdit));

describe("what a page answers", () => {
  it("is what the app says, or why it can't", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), fc.boolean(), async (id, canEdit) => {
        expect(await ask("look", { id }, canEdit)).toEqual({
          _tag: "answer",
          value: { id },
        });
        const changed = await ask("change", { id }, canEdit);
        expect(changed).toMatchObject({
          _tag: "failure",
          message: canEdit
            ? `No ${id}`
            : expect.stringContaining("Look and edit"),
        });
      }),
    );
  });

  it("does not reach the app with what it did not describe", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), fc.jsonValue(), async (tool, given) => {
        const isRight = Schema.is(input)(given);
        fc.pre(!isRight);
        expect((await ask("look", given, true))._tag).toBe("failure");
        fc.pre(!Object.hasOwn(tools, tool));
        expect(await ask(tool, { id: "a" }, true)).toMatchObject({
          message: expect.stringContaining("no tool named"),
        });
      }),
    );
    // Every object has these without anybody having put them there.
    for (const tool of ["constructor", "toString", "__proto__"]) {
      expect((await ask(tool, { id: "a" }, true))._tag).toBe("failure");
    }
  });

  it("is not lost when the app breaks", async () => {
    expect(await ask("change", { id: "broken" }, true)).toEqual({
      _tag: "failure",
      message: "Something went wrong in App.",
    });
  });
});
