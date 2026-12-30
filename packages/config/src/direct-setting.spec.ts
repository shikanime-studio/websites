import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { directSetting } from "./direct-setting";

const linter = new Linter();
const isRefused = (code: string) =>
  linter.verify(code, {
    plugins: { studio: { rules: { "direct-setting": directSetting } } },
    rules: { "studio/direct-setting": "error" },
  }).length > 0;

const word = fc.stringMatching(/^[A-Z]{3,10}$/);
const use = fc.constantFrom(
  (value: string) => `tell(${value})`,
  (value: string) => `const it = ${value} ?? "";`,
  (value: string) => `({ it: ${value} })`,
);

describe("the lint rule for settings", () => {
  it("refuses one that is read where it is used", async () => {
    await fc.assert(
      fc.property(word, use, (word, use) => {
        for (const read of [
          `import.meta.env.VITE_${word}`,
          `import.meta.env.PUBLIC_${word}`,
          `process.env.${word}`,
          `env.${word}_SECRET`,
          `env.${word}_CLIENT_ID`,
        ]) {
          expect(isRefused(use(read))).toBe(true);
        }
      }),
    );
  });

  it("lets a Worker reach what is bound to it, and a build know itself", async () => {
    await fc.assert(
      fc.property(use, (use) => {
        for (const read of [
          "import.meta.env.DEV",
          "import.meta.env.PROD",
          "import.meta.env.SITE",
          "import.meta.env",
          "env.DB",
          "env.BUCKET",
          "env.PEOPLE_PACE",
          "env",
        ]) {
          expect(isRefused(use(read))).toBe(false);
        }
      }),
    );
  });
});
