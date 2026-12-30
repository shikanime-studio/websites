import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { namedFailure } from "./named-failure";

const linter = new Linter();
const isRefused = (code: string) =>
  linter.verify(code, {
    plugins: { studio: { rules: { "named-failure": namedFailure } } },
    rules: { "studio/named-failure": "error" },
  }).length > 0;

const name = fc.constantFrom("error", "cause", "_", "{ reason }");
const body = fc.constantFrom("null", "undefined", "tell()", "{}", "[]");

/** Each way to catch something, with what it is given and what it answers. */
const ways = fc.constantFrom(
  (taken: string, answer: string) => `ask().catch((${taken}) => ${answer})`,
  (taken: string, answer: string) =>
    `ask.pipe(Effect.catch((${taken}) => ${answer}))`,
  (taken: string, answer: string) =>
    `Effect.catchCause(ask, (${taken}) => ${answer})`,
  (taken: string, answer: string) =>
    `Effect.match({ onFailure: (${taken}) => ${answer} })`,
  (taken: string, answer: string) =>
    `Effect.match({ onFailure: function (${taken}) { ${answer} } })`,
  (taken: string, answer: string) =>
    `try { ask(); } catch ${taken && `(${taken})`} { ${answer} }`,
);

describe("the lint rule for failures", () => {
  it("refuses what catches a failure and does not take it", async () => {
    await fc.assert(
      fc.property(ways, name, body, (way, taken, answer) => {
        expect(isRefused(way("", answer))).toBe(true);
        expect(isRefused(way(taken, answer))).toBe(false);
      }),
    );
  });

  it("lets a failure be ignored only where the log says so", async () => {
    await fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (isPiped, isLogged) => {
        const told = isLogged ? "{ log: true }" : "";
        const code = isPiped
          ? `ask.pipe(Effect.ignore${isLogged ? `(${told})` : ""})`
          : `Effect.ignore(ask${isLogged ? `, ${told}` : ""})`;
        expect(isRefused(code)).toBe(!isLogged);
      }),
    );
  });

  it("leaves everything else alone", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("then", "finally", "map", "onSuccess"),
        body,
        (method, answer) => {
          expect(isRefused(`ask().${method}(() => ${answer})`)).toBe(false);
          expect(isRefused(`({ ${method}: () => ${answer} })`)).toBe(false);
        },
      ),
    );
  });
});
