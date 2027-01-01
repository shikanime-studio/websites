import { Linter } from "eslint";
import * as fc from "fast-check";
import * as ts from "typescript-eslint";
import { describe, expect, it } from "vitest";
import { echo } from "./echo";

const linter = new Linter();
const refusals = (code: string, ...options: readonly string[]) =>
  linter.verify(
    code,
    {
      files: ["**/*.ts"],
      languageOptions: { parser: ts.parser },
      plugins: { comments: { rules: { echo } } },
      rules: { "comments/echo": ["error", ...options] },
    },
    { filename: "a.ts" },
  ).length;

/** A line, and a comment in its own words. */
const echoed = fc.constantFrom(
  ["The photo that is open.", "const openPhoto = 1;"],
  ["Opens the photo.", "function openPhoto() {}"],
  ["The size of a photo", "const photoSize = 1;"],
  ["Removing the files", "function removeFile() {}"],
);
/** What no line above has. */
const news = fc.constantFrom("slowly", "because", "phones", "metres");
const written = fc.constantFrom(
  (text: string) => `/** ${text} */`,
  (text: string) => `/* ${text} */`,
  (text: string) => `// ${text}`,
  (text: string) => `/**\n * ${text}\n */`,
);

describe("the rule for comments that repeat the code", () => {
  it("refuses one in the words of the line under it", async () => {
    await fc.assert(
      fc.property(echoed, written, ([text, line], write) => {
        expect(refusals(`${write(text)}\n${line}`)).toBe(1);
      }),
    );
  });

  it("lets through one that says a word more", async () => {
    await fc.assert(
      fc.property(echoed, written, news, ([text, line], write, more) => {
        expect(refusals(`${write(`${text} ${more}`)}\n${line}`)).toBe(0);
      }),
    );
  });

  it("lets through a warning, and what tools read", async () => {
    const other = fc.constantFrom("not", "never", "only", "`photo`", "@param");
    await fc.assert(
      fc.property(echoed, written, other, ([text, line], write, more) => {
        expect(refusals(`${write(`${more} ${text}`)}\n${line}`)).toBe(0);
      }),
    );
  });

  it("lets through a line of several, and one beside the code", async () => {
    await fc.assert(
      fc.property(echoed, ([text, line]) => {
        expect(refusals(`// It is slow.\n// ${text}\n${line}`)).toBe(0);
        expect(refusals(`${line} // ${text}\n${line}`)).toBe(0);
      }),
    );
  });

  it("leaves those of exports alone where Docs shows them", async () => {
    await fc.assert(
      fc.property(echoed, written, ([text, line], write) => {
        const code = `${write(text)}\nexport ${line}`;
        expect(refusals(code)).toBe(1);
        expect(refusals(code, "exports")).toBe(0);
        expect(refusals(`${write(text)}\n${line}`, "exports")).toBe(1);
      }),
    );
  });
});
