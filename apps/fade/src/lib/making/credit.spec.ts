import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { creditIn, withCredit } from "./credit";

/** Names that could end a line, a text or a comment. */
const name = fc.oneof(
  fc.string({ unit: "binary" }),
  fc
    .array(fc.constantFrom('"', "\\", "\n", "*/", " by ", "a"))
    .map((parts) => parts.join("")),
);
const credit = fc.record({ name, author: name }, { requiredKeys: ["name"] });
const code = fc
  .array(fc.stringMatching(/^[a-z ={}"]{0,20}$/))
  .map((lines) => lines.join("\n"));

/** Two rare characters would end the line, and become a space. */
const onOneLine = (text: string) => text.replace(/[\u2028\u2029]/g, " ");

describe("the credit of an effect", () => {
  it("is read back from the code, whatever the names are", async () => {
    await fc.assert(
      fc.property(credit, code, (from, source) => {
        const { author } = from;
        expect(creditIn(withCredit(source, from))).toEqual({
          name: onOneLine(from.name),
          ...(author !== undefined && { author: onOneLine(author) }),
        });
      }),
    );
  });

  it("is one line above the code, however often it is set", async () => {
    await fc.assert(
      fc.property(credit, credit, code, (first, last, source) => {
        const once = withCredit(source, last);
        expect(once.endsWith(`\n${source}`)).toBe(true);
        expect(once.slice(0, -source.length - 1 || undefined)).not.toMatch(
          /[\r\u2028\u2029]/,
        );
        expect(once.split("\n")).toHaveLength(source.split("\n").length + 1);
        expect(withCredit(withCredit(source, first), last)).toBe(once);
      }),
    );
  });

  it("is nothing for code without it", async () => {
    await fc.assert(
      fc.property(code, (source) => {
        expect(creditIn(source)).toBeUndefined();
      }),
    );
  });
});
