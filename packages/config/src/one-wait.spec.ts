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
  "<StudioBlockLoading height={320} />",
  "<StudioContentLoading />",
  "<StudioFormLoading />",
  '<StudioCardsLoading ratio="1" />',
  "<StudioRowsLoading height={48} />",
);
const part = fc.constantFrom("Loaded", "Part", "StudioTogether");
const around = fc.constantFrom("div", "ul", "PageShell");

describe("the lint rule for what loads", () => {
  it("takes an outline only where it stands for what loads", async () => {
    await fc.assert(
      fc.property(around, outline, part, (element, outline, part) => {
        const drawn = `<${element}>${outline}</${element}>`;
        expect(isRefused(drawn)).toBe(true);
        expect(isRefused(`<${part}>${drawn}</${part}>`)).toBe(true);
        expect(isRefused(`<${part} waiting={${drawn}} />`)).toBe(false);
      }),
    );
  });

  it("refuses an outline that an app draws by itself", async () => {
    await fc.assert(
      fc.property(around, (element) => {
        const drawn = `<${element}><Skeleton height={14} /></${element}>`;
        expect(isRefused(drawn)).toBe(true);
        expect(isRefused(`<Part waiting={${drawn}} />`)).toBe(true);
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
