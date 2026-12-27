import type { FlagshipBinding } from "@cloudflare/flagship/server";
import type { BooleanFlags } from "./index";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fallbacks, resolveFlags } from "./server";

const names = fc.string({ minLength: 1, maxLength: 12 });
/** Any registry an app could declare, in which every flag has its own key. */
const registries = fc
  .uniqueArray(fc.record({ name: names, key: names, fallback: fc.boolean() }), {
    selector: ({ name }) => name,
    maxLength: 8,
  })
  .map((flags): BooleanFlags =>
    Object.fromEntries(
      flags.map(({ name, key, fallback }, index) => [
        name,
        { key: `${key}-${String(index)}`, fallback },
      ]),
    ),
  );

/** What Flagship can say of one flag. */
const answers = fc.constantFrom("on", "off", "throws", "refuses", "nonsense");
type Answer = "on" | "off" | "throws" | "refuses" | "nonsense";

/** The provider keeps the first binding it gets, so only the answers change. */
let answerOf: (key: string) => Answer = () => "throws";
const binding = {
  getBooleanDetails: (flagKey: string) => {
    const answer = answerOf(flagKey);
    if (answer === "throws") return Promise.reject(new Error("unreachable"));
    return Promise.resolve({
      flagKey,
      value: answer === "nonsense" ? "yes" : answer === "on",
      ...(answer === "refuses" && { errorCode: "FLAG_NOT_FOUND" }),
    });
  },
} as unknown as FlagshipBinding;

describe("resolveFlags", () => {
  it("is what each flag falls back to when there is no binding", async () => {
    await fc.assert(
      fc.asyncProperty(registries, async (flags) => {
        const resolved = await resolveFlags({ binding: undefined, flags });
        expect(resolved).toEqual(fallbacks(flags));
        expect(Object.keys(resolved)).toEqual(Object.keys(flags));
        for (const [name, { fallback }] of Object.entries(flags)) {
          expect(resolved[name]).toBe(fallback);
        }
      }),
    );
  });

  it("is what Flagship says, and the fallback of each flag it says nothing of", async () => {
    await fc.assert(
      fc.asyncProperty(
        registries,
        fc.array(answers, { minLength: 8, maxLength: 8 }),
        async (flags, some) => {
          const said = new Map(
            Object.values(flags).map(({ key }, index) => [key, some[index]]),
          );
          answerOf = (key) => said.get(key) ?? "throws";
          const resolved = await resolveFlags({ binding, flags });
          for (const [name, { key, fallback }] of Object.entries(flags)) {
            const answer = said.get(key);
            const isKnown = answer === "on" || answer === "off";
            expect(resolved[name]).toBe(isKnown ? answer === "on" : fallback);
          }
        },
      ),
    );
  });
});
