import type { FlagshipBinding } from "@cloudflare/flagship/server";
import type { BooleanFlags } from "./index";
import type { LimitName } from "./plans";
import { Effect, Struct } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { flagshipProvider } from "./cloudflare";
import { defaultPlan, limits, Plan, studioLimits } from "./plans";
import {
  fallbacks,
  limitOf,
  planOf,
  resolveFlags,
  studioLimitOf,
} from "./server";

const run = Effect.runPromise;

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

/** The provider that came first is kept, so only the answers change. */
let answerOf: (key: string) => Answer = () => "throws";
/** What else Flagship says, by flag, and what it was told of who asks. */
let saidOf: (key: string) => unknown = () => undefined;
let told: Array<[key: string, context: unknown]> = [];
const say = (flagKey: string, _: unknown, context: unknown) => {
  told.push([flagKey, context]);
  const value = saidOf(flagKey);
  return value === undefined
    ? Promise.reject(new Error("unreachable"))
    : Promise.resolve({ flagKey, value });
};
const binding = {
  getStringDetails: say,
  getNumberDetails: say,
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
const provider = flagshipProvider(binding);

describe("resolveFlags", () => {
  it("is what each flag falls back to when nobody has flags", async () => {
    await fc.assert(
      fc.asyncProperty(registries, async (flags) => {
        const resolved = await run(
          resolveFlags({ provider: undefined, flags }),
        );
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
          const resolved = await run(resolveFlags({ provider, flags }));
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

const plans = fc.constantFrom(...Plan.literals);
const limitNames = fc.constantFrom<LimitName>(...Struct.keys(limits));
const people = fc.uuid();

describe("the plan of someone", () => {
  it("is what Flagship says when that is a plan, and else the usual one", async () => {
    const said = fc.oneof(
      plans,
      fc.string(),
      fc.constantFrom("toString", 1, null, undefined),
    );
    await fc.assert(
      fc.asyncProperty(people, said, async (person, value) => {
        saidOf = () => value;
        told = [];
        const known = Plan.literals.find((plan) => plan === value);
        expect(await run(planOf({ provider, person }))).toBe(
          known ?? defaultPlan,
        );
        expect(told).toEqual([["plan", { targetingKey: person }]]);
      }),
    );
  });

  it("is the usual one for who is not known, asking nobody", async () => {
    saidOf = () => "studio";
    told = [];
    expect(await run(planOf({ provider, person: null }))).toBe(defaultPlan);
    expect(await run(planOf({ provider: undefined, person: "a" }))).toBe(
      defaultPlan,
    );
    expect(told).toEqual([]);
  });
});

const notAmounts = fc.oneof(
  fc.integer({ max: -1 }),
  fc.constantFrom(0.5, Number.NaN, Infinity, "9", null, undefined),
);

describe("a limit of the whole studio", () => {
  const limit = "transfertBytes";
  const { key, most } = studioLimits[limit];

  it("is what Flagship says without naming anyone, else the table's", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.record({ value: fc.maxSafeNat(), isAmount: fc.constant(true) }),
          fc.record({ value: notAmounts, isAmount: fc.constant(false) }),
        ),
        async ({ value, isAmount }) => {
          saidOf = () => value;
          told = [];
          expect(await run(studioLimitOf({ provider, limit }))).toBe(
            isAmount ? value : most,
          );
          expect(told).toEqual([[key, {}]]);
        },
      ),
    );
  });

  it("is the table's where there is no Flagship", async () => {
    expect(await run(studioLimitOf({ provider: undefined, limit }))).toBe(most);
  });
});

describe("a limit", () => {
  it("is what Flagship says for the plan and the person, else the table's", async () => {
    await fc.assert(
      fc.asyncProperty(
        people,
        plans,
        limitNames,
        fc.oneof(
          fc.record({ value: fc.maxSafeNat(), isAmount: fc.constant(true) }),
          fc.record({ value: notAmounts, isAmount: fc.constant(false) }),
        ),
        async (person, plan, limit, { value, isAmount }) => {
          saidOf = (key) => (key === "plan" ? plan : value);
          told = [];
          const { key } = limits[limit];
          expect(await run(limitOf({ provider, person, limit }))).toBe(
            isAmount ? value : limits[limit][plan],
          );
          expect(told).toEqual([
            ["plan", { targetingKey: person }],
            [key, { targetingKey: person, plan }],
          ]);
        },
      ),
    );
  });

  it("is that of the usual plan where there is no Flagship", async () => {
    await fc.assert(
      fc.asyncProperty(people, limitNames, async (person, limit) => {
        expect(await run(limitOf({ provider: undefined, person, limit }))).toBe(
          limits[limit][defaultPlan],
        );
      }),
    );
  });
});
