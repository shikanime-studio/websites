import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fastRefresh } from "./fast-refresh";

const linter = new Linter();
const refusals = (lines: readonly string[], filename: string) =>
  linter.verify(
    lines.join("\n"),
    {
      files: ["**/*.ts", "**/*.tsx"],
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { react: { rules: { "fast-refresh": fastRefresh } } },
      rules: { "react/fast-refresh": "error" },
    },
    { filename },
  ).length;

/** What a file may have at its top, without `export`. */
const written = {
  component: (at: number) => `function Part${at}() { return <b /> }`,
  wrapped: (at: number) => `const Part${at} = memo(Other)`,
  constant: (at: number) => `const Most${at} = 12`,
  helper: (at: number) => `const helperOf${at} = () => 1`,
  table: (at: number) => `const Table${at} = { a: 1 }`,
};
const one = fc.record({
  kind: fc.constantFrom("component", "wrapped", "constant", "helper", "table"),
  isExported: fc.boolean(),
});
const file = fc.array(one, { maxLength: 6 });
type Line = typeof one extends fc.Arbitrary<infer Value> ? Value : never;

const lineOf = ({ kind, isExported }: Line, at: number) =>
  `${isExported ? "export " : ""}${written[kind](at)}`;
const isComponent = ({ kind }: Line) =>
  kind === "component" || kind === "wrapped";
const isLoose = ({ kind }: Line) => kind === "helper" || kind === "table";

describe("the rule for files that keep their state", () => {
  it("lets a file with a component export nothing that React can't follow", async () => {
    await fc.assert(
      fc.property(file, (lines) => {
        const exported = lines.filter(({ isExported }) => isExported);
        const expected = exported.some(isComponent)
          ? exported.filter(isLoose)
          : lines.filter((line) => !line.isExported && isComponent(line));
        expect(refusals(lines.map(lineOf), "A.tsx")).toBe(expected.length);
      }),
    );
  });

  it("looks at files with components only, and not at tests", () => {
    const lines = ["export const A = () => 1;", "export const b = {};"];
    expect(refusals(lines, "A.tsx")).toBe(1);
    expect(refusals(lines, "a.ts")).toBe(0);
    expect(refusals(lines, "A.spec.tsx")).toBe(0);
  });

  it("refuses to pass on all of another file", () => {
    expect(
      refusals(['export * from "./a";', "export const A = () => 1"], "A.tsx"),
    ).toBe(1);
  });
});
