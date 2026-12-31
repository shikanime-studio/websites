import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hostImport } from "./host-import";

const linter = new Linter();
const messagesOf = (code: string) =>
  linter.verify(code, {
    plugins: { studio: { rules: { "host-import": hostImport } } },
    rules: { "studio/host-import": "error" },
  });

const word = fc.stringMatching(/^[a-z]{3,10}$/);
const taking = fc.constantFrom(
  (from: string) => `import { it } from "${from}";`,
  (from: string) => `import * as it from "${from}";`,
  (from: string) => `import "${from}";`,
  (from: string) => `const it = () => import("${from}");`,
  (from: string) => `export { it } from "${from}";`,
  (from: string) => `export * from "${from}";`,
);

describe("the lint rule for the host of an app", () => {
  it("refuses each way to take something from it", async () => {
    await fc.assert(
      fc.property(taking, word, (taking, word) => {
        for (const host of [`cloudflare:${word}`, "drizzle-orm/d1"]) {
          expect(messagesOf(taking(host))).toMatchObject([
            { messageId: "host" },
          ]);
        }
      }),
    );
  });

  it("lets everything else in", async () => {
    await fc.assert(
      fc.property(taking, word, (taking, word) => {
        for (const other of [
          `./${word}`,
          `../platform`,
          `drizzle-orm/${word}-core`,
          `@cloudflare/${word}`,
        ]) {
          expect(messagesOf(taking(other))).toEqual([]);
        }
      }),
    );
  });
});
