import { Linter } from "eslint";
import * as fc from "fast-check";
import * as ts from "typescript-eslint";
import { describe, expect, it } from "vitest";
import { oneName } from "./one-name";

const linter = new Linter();
const refusals = (code: string) =>
  linter
    .verify(
      code,
      {
        files: ["**/*.ts"],
        languageOptions: { parser: ts.parser },
        plugins: { names: { rules: { "one-name": oneName } } },
        rules: { "names/one-name": "error" },
      },
      { filename: "a.ts" },
    )
    .map(({ message }) => message);

const [first, second] = ["first", "second"];
const refused = `Use \`${first}\` itself: \`${second}\` is only another name.`;

/** What gives the first name, and never changes what it stands for. */
const steady = fc.constantFrom(
  (rest: string) => `const ${first} = make(); ${rest}`,
  (rest: string) => `let ${first} = make(); ${rest}`,
  (rest: string) => `const { ${first} = 1 } = make(); ${rest}`,
  (rest: string) => `import { ${first} } from "b"; ${rest}`,
  (rest: string) => `function ${first}() {} ${rest}`,
  (rest: string) => `function f(${first} = 1) { ${rest} }`,
  (rest: string) => `for (const ${first} of all) { ${rest} }`,
);
const keyword = fc.constantFrom("const", "let");

describe("the rule for one name", () => {
  it("refuses another name for what never changes", async () => {
    await fc.assert(
      fc.property(steady, keyword, (around, keyword) => {
        const code = around(`${keyword} ${second} = ${first};`);
        expect(refusals(code)).toEqual([refused]);
      }),
    );
  });

  it("refuses to export it under another name", () => {
    expect(
      refusals(`const ${first} = 1; export const ${second} = ${first};`),
    ).toEqual([refused]);
  });

  it("lets through a copy of what changes, before or after", async () => {
    const change = fc.constantFrom(`${first} = 2;`, `${first}++;`);
    await fc.assert(
      fc.property(change, keyword, fc.boolean(), (change, keyword, isLate) => {
        const copy = `${keyword} ${second} = ${first};`;
        const lines = isLate ? [copy, change] : [change, copy];
        expect(refusals(`let ${first} = 1; ${lines.join(" ")}`)).toEqual([]);
      }),
    );
  });

  it("lets through a start that moves on", async () => {
    await fc.assert(
      fc.property(steady, (around) => {
        const code = around(`let ${second} = ${first}; ${second} += 1;`);
        expect(refusals(code)).toEqual([]);
      }),
    );
  });

  it("lets through a type of its own, and what has no name here", () => {
    expect(
      refusals(`const ${first} = 1; const ${second}: number = ${first};`),
    ).toEqual([]);
    expect(refusals(`const ${second} = undefined;`)).toEqual([]);
  });
});
