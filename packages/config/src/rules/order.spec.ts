import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { orderRules, placeOf } from "./order";

const linter = new Linter();
const config: Linter.Config = {
  plugins: { order: { rules: orderRules } },
  rules: {
    "order/imports": "error",
    "order/exports": "error",
    "order/names": "error",
  },
};
const refusals = (code: string) => linter.verify(code, config).length;
const fixed = (code: string) => linter.verifyAndFix(code, config).output;

const name = fc.stringMatching(/^x[a-zA-Z]{1,4}\d{0,2}$/);
const names = fc.uniqueArray(name, {
  minLength: 1,
  maxLength: 8,
  selector: (all) => all.toLowerCase().replaceAll(/0(?=\d)/g, ""),
});
const source = fc
  .tuple(fc.constantFrom("node:", "", "@a/", "#", "~/", "./", "../"), name)
  .map((parts) => parts.join(""));
const sources = fc.uniqueArray(source, { minLength: 1, maxLength: 8 });

const linesOf = (code: string) => code.split("\n").toSorted();

describe("the order of imports and exports", () => {
  it("puts any list in order, keeping all that was in it", async () => {
    const list = fc.oneof(
      sources.map((all) =>
        all.map((from, at) => `import { a${at} } from "${from}";`).join("\n"),
      ),
      sources.map((all) =>
        all.map((from) => `export * from "${from}";`).join("\n"),
      ),
    );
    await fc.assert(
      fc.property(list, (code) => {
        const output = fixed(code);
        expect(refusals(output)).toBe(0);
        expect(linesOf(output)).toEqual(linesOf(code));
      }),
    );
  });

  it("puts the names of one line in order", async () => {
    await fc.assert(
      fc.property(names, fc.boolean(), (all, isImport) => {
        const line = (list: string[]) =>
          `${isImport ? "import" : "export"} { ${list.join(", ")} } from "a";`;
        const sorted = all.toSorted((a, b) =>
          a.localeCompare(b, "en-US", { numeric: true, sensitivity: "base" }),
        );
        expect(fixed(line(all))).toBe(line(sorted));
      }),
    );
  });

  it("moves nothing past an import that is there for what it does", () => {
    const code = 'import { b } from "b";\nimport "c";\nimport { a } from "a";';
    expect(refusals(code)).toBe(0);
  });

  it("leaves the move to a person where a comment is in between", () => {
    const code = 'import { b } from "b";\n// Why.\nimport { a } from "a";';
    expect(refusals(code)).toBe(1);
    expect(fixed(code)).toBe(code);
  });

  it("puts types first, then what is further away", () => {
    const places = [
      placeOf("effect", true),
      placeOf("./a", true),
      placeOf("node:fs", false),
      placeOf("effect", false),
      placeOf("#a/b", false),
      placeOf("./a", false),
    ];
    expect(places).toEqual(places.toSorted((a, b) => a - b));
  });
});
