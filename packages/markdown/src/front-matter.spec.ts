import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { NotPlain, readFields } from "./front-matter";

const word = fc
  .stringMatching(/^[A-Za-zéü写真]{1,8}$/)
  .filter((text) => !/^(?:true|false|null)$/i.test(text));
const words = fc.array(word, { minLength: 1, maxLength: 6 });
const name = fc.stringMatching(/^[a-z]{1,8}$/);

describe("the fields above a text", () => {
  it("are words, on their line or on the ones below, and numbers", async () => {
    const field = fc.oneof(
      fc.integer().map((value) => ({ value, written: ` ${value}` })),
      fc.tuple(words, fc.boolean()).map(([all, below]) => ({
        value: all.join(" "),
        written: below
          ? all.map((one) => `\n  ${one}`).join("")
          : ` ${all.join(" ")}`,
      })),
    );
    await fc.assert(
      fc.property(
        fc.dictionary(name, field, { noNullPrototype: true }),
        (all) => {
          fc.pre(Object.keys(all).length > 0);
          const written = Object.entries(all).map(
            ([key, one]) => `${key}:${one.written}`,
          );
          expect(Effect.runSync(readFields(written.join("\n")))).toEqual(
            Object.fromEntries(
              Object.entries(all).map(([key, { value }]) => [key, value]),
            ),
          );
        },
      ),
    );
  });

  it("are refused when YAML would read something else in them", () => {
    for (const written of [
      ...["a", "a:", "a: [b]", "a: 'b'", "a: b: c", "a: b # c", "a: true"],
      ...["a: 0x1f", "a: 1e5", "a: |\n  b", "a: b\na: c", "  a", "a: - b", ""],
    ])
      expect(Effect.runSync(Effect.flip(readFields(written)))).toBeInstanceOf(
        NotPlain,
      );
  });
});
