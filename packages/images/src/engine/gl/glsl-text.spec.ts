import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { replaceLookups, withoutCopies } from "./glsl-text";

const anyName = fc.stringMatching(/^[a-z]\w{0,5}$/);
const anyChain = fc.array(anyName, { maxLength: 3 });
const chained = (fields: readonly string[]) =>
  fields.map((field) => `.${field}`).join("");

/** An index, which may itself look something up in the same list. */
const { index: anyIndex } = fc.letrec<{ index: string }>((tie) => ({
  index: fc.oneof(
    { maxDepth: 3 },
    fc.nat(99).map(String),
    fc
      .tuple(tie("index"), anyChain)
      .map(([index, fields]) => `list[${index}]${chained(fields)} + 1`),
  ),
}));

describe("replaceLookups", () => {
  it("leaves no lookup, and puts each where it was", async () => {
    await fc.assert(
      fc.property(anyIndex, anyChain, fc.nat(3), (index, fields, most) => {
        const code = `f(other[1], my_list[2], list[${index}]${chained(fields)});`;
        const read = replaceLookups(code, "list", (lookup) => {
          const taken = Math.min(most, lookup.fields.length);
          const own = chained(lookup.fields.slice(0, taken));
          return { value: `{${lookup.index}}${own}`, taken };
        });
        expect(read).not.toMatch(/(?<!\w)list\[/);
        const back = read.replaceAll("{", "list[").replaceAll("}", "]");
        expect(back).toBe(code);
      }),
    );
  });
});

describe("withoutCopies", () => {
  it("reads fields from the list, and keeps a copy that is used whole", async () => {
    await fc.assert(
      fc.property(anyName, anyName, fc.boolean(), (copy, field, isWhole) => {
        const own = `${copy}_0`;
        const use = isWhole ? `f(${own});` : `f(${own}.${field});`;
        const code = `{\n  Thing ${own} = list[i];\n  ${use}\n} f(${own}.x);`;
        const read = withoutCopies(code, "list");
        expect(read).toBe(
          isWhole ? code : `{\n    f(list[i].${field});\n} f(${own}.x);`,
        );
      }),
    );
  });
});
