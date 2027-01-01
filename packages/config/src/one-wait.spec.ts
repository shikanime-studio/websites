import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { oneWait } from "./one-wait";

const linter = new Linter();
const isRefused = (code: string) =>
  linter.verify(`(${code})`, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { studio: { rules: { "one-wait": oneWait } } },
    rules: { "studio/one-wait": "error" },
  }).length > 0;

const outline = fc.constantFrom(
  "<Skeleton height={320} />",
  '<Skeleton height={14} width="40%" />',
);
const outlines = fc
  .array(outline, { minLength: 1, maxLength: 4 })
  .map((all) => all.join(""));
const around = fc.constantFrom("div", "ul", "PageShell");

describe("the lint rule for what loads", () => {
  it("takes outlines only where something says that they load", async () => {
    await fc.assert(
      fc.property(around, outlines, (element, inside) => {
        const drawn = `<${element}>${inside}</${element}>`;
        expect(isRefused(drawn)).toBe(true);
        expect(isRefused(`<StudioWaiting>${drawn}</StudioWaiting>`)).toBe(
          false,
        );
      }),
    );
  });

  it("refuses a Suspense that shows something while it waits", async () => {
    await fc.assert(
      fc.property(around, (inside) => {
        const waiting = `<${inside} />`;
        expect(
          isRefused(`<Suspense fallback={${waiting}}>${waiting}</Suspense>`),
        ).toBe(true);
        expect(isRefused(`<Suspense>${waiting}</Suspense>`)).toBe(false);
        expect(isRefused(`<Part waiting={${waiting}}>${waiting}</Part>`)).toBe(
          false,
        );
      }),
    );
  });
});
