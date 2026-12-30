import type { Prop } from "./types";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as fc from "fast-check";
import { afterAll, describe, expect, it } from "vitest";
import { describeExports, describeProps, isCode, readProgram } from "./types";

const folder = mkdtempSync(path.join(tmpdir(), "reference-"));
afterAll(() => rmSync(folder, { recursive: true }));

const word = fc.stringMatching(/^[a-z]{3,8}$/).map((text) => `a${text}Z`);
const summary = fc.stringMatching(/^[A-Z][a-z ]{0,20}[a-z]$/);

const prop: fc.Arbitrary<Prop> = fc
  .record({
    name: word,
    type: fc.constantFrom("string", "number", "readonly string[]"),
    isRequired: fc.boolean(),
    start: fc.constant<string | undefined>(undefined),
    summary,
  })
  .chain((one) =>
    one.type === "number" && !one.isRequired
      ? fc.nat(99).map((start) => ({ ...one, start: String(start) }))
      : fc.constant(one),
  );
const props = fc.uniqueArray(prop, { selector: ({ name }) => name });

const component = (given: readonly Prop[]) => `
/** A part. */
export function Part({ ${given
  .map(({ name, start }) => (start ? `${name} = ${start}` : name))
  .join(", ")} }: {
${given
  .map(
    (one) =>
      `/** ${one.summary} */ ${one.name}${one.isRequired ? "" : "?"}: ${one.type};`,
  )
  .join("\n")}
}) { return null; }
export const usePart = () => 1;
export function toPart() {}
export type PartName = string;
export const parts = 3;
`;

let files = 0;
const write = (source: string): string => {
  files += 1;
  const file = path.join(folder, `Part${String(files)}.tsx`);
  writeFileSync(file, source);
  return file;
};

describe("what is read from the code", () => {
  it("has every option of a component as it was written", async () => {
    await fc.assert(
      fc.property(props, (given) => {
        const file = write(component(given));
        expect(describeProps(readProgram([file]), [file], "Part")).toEqual(
          given,
        );
      }),
      { numRuns: 8 },
    );
  }, 60_000);

  it("tells the kinds of what can be imported apart, also through another file", () => {
    const file = write(component([]));
    const index = write(`export * from "./${path.basename(file, ".tsx")}";`);
    const program = readProgram([file, index]);
    const found = describeExports(program, index);
    expect(found).toEqual(describeExports(program, file));
    expect(
      Object.fromEntries(found.map(({ name, kind }) => [name, kind])),
    ).toEqual({
      Part: "component",
      PartName: "type",
      parts: "value",
      toPart: "function",
      usePart: "hook",
    });
  }, 60_000);

  it("names what is in a module as it is used", () => {
    const file = write(component([]));
    const index = write(
      `export * as Parts from "./${path.basename(file, ".tsx")}";`,
    );
    const program = readProgram([file, index]);
    expect(describeExports(program, index)).toEqual(
      describeExports(program, file).map((one) => ({
        ...one,
        name: `Parts.${one.name}`,
      })),
    );
  }, 60_000);

  it("leaves out what is not one file of code", () => {
    expect(["a.css", "a.astro", "a/*.ts", "a/*"].some(isCode)).toBe(false);
    expect(["a.ts", "b/a.tsx"].every(isCode)).toBe(true);
  });
});
