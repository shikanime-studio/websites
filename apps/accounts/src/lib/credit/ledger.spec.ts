// @vitest-environment node
import { costOf, MeterSchema } from "@shikanime-studio/accounts-sdk/prices";
import { Cause, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { openDatabase } from "../../testings/database";
import { addPeople } from "../../testings/people";
import {
  addPayment,
  entriesOf,
  leftOf,
  refundPayment,
  returnCredit,
  takeCredit,
} from "./ledger";

const people = ["ann", "bo"] as const;
const person = fc.constantFrom(...people);
/** Few of each, so that the same comes again. */
const app = fc.constantFrom("boites", "fade");
const key = fc.constantFrom("a", "b", "c");
const payment = fc.nat(2).map((at) => `pi_${String(at)}`);

const step = fc.oneof(
  fc.record({
    _tag: fc.constant("add" as const),
    person,
    payment,
    micros: fc.integer({ min: 1, max: 5000 }),
  }),
  fc.record({
    _tag: fc.constant("take" as const),
    ...{ person, app, key },
    meter: fc.constantFrom(...MeterSchema.literals),
    units: fc.integer({ min: 1, max: 200 }),
  }),
  fc.record({ _tag: fc.constant("return" as const), person, app, key }),
  fc.record({
    _tag: fc.constant("refund" as const),
    payment,
    refundedMicros: fc.integer({ min: 0, max: 5000 }),
  }),
);
type Step = typeof step extends fc.Arbitrary<infer S> ? S : never;

/** The same, in the simplest way that it can be said. */
function simplest() {
  const left = new Map<string, number>(people.map((name) => [name, 0]));
  const paid = new Map<string, { person: string; refunded: number }>();
  const taken = new Map<string, { cost: number; isBack: boolean }>();
  const change = (who: string, by: number) =>
    left.set(who, (left.get(who) ?? 0) + by);

  /** Says how a taking ends, and nothing of the other steps. */
  const run = (step: Step): string | null => {
    if (step._tag === "add") {
      if (paid.has(step.payment)) return null;
      paid.set(step.payment, { person: step.person, refunded: 0 });
      change(step.person, step.micros);
      return null;
    }
    if (step._tag === "refund") {
      const known = paid.get(step.payment);
      if (!known) return "UnknownPayment";
      if (step.refundedMicros <= known.refunded) return null;
      change(known.person, known.refunded - step.refundedMicros);
      known.refunded = step.refundedMicros;
      return null;
    }
    const id = `${step.app}/${step.person}/${step.key}`;
    const use = taken.get(id);
    if (step._tag === "return") {
      if (!use || use.isBack) return null;
      use.isBack = true;
      change(step.person, use.cost);
      return null;
    }
    if (use) return use.isBack ? "CreditReturned" : "taken";
    const cost = costOf(step.meter, step.units);
    if ((left.get(step.person) ?? 0) < cost) return "NotEnoughCredit";
    taken.set(id, { cost, isBack: false });
    change(step.person, -cost);
    return "taken";
  };
  return { left, run };
}

const doneIn = (db: ReturnType<typeof openDatabase>) => async (step: Step) => {
  if (step._tag === "take") {
    const exit = await Effect.runPromiseExit(takeCredit(db, step));
    if (Exit.isSuccess(exit)) return "taken";
    const error = Cause.squash(exit.cause);
    return error instanceof Error ? error.name : "unknown";
  }
  const work = {
    add: (it: Extract<Step, { _tag: "add" }>) =>
      addPayment(db, { ...it, session: `cs_${it.payment}` }),
    return: (it: Extract<Step, { _tag: "return" }>) => returnCredit(db, it),
    refund: (it: Extract<Step, { _tag: "refund" }>) => refundPayment(db, it),
  };
  if (step._tag === "refund") {
    const told = work.refund(step).pipe(
      Effect.as(null),
      Effect.catchTag("UnknownPayment", ({ _tag }) => Effect.succeed(_tag)),
    );
    return Effect.runPromise(told);
  }
  await Effect.runPromise<unknown, never>(
    step._tag === "add" ? work.add(step) : work.return(step),
  );
  return null;
};

it("counts each payment, use, return and refund once, and never lends", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(step, { maxLength: 25 }),
      fc.integer({ min: 1, max: 25 }),
      async (steps, mostShown) => {
        const db = openDatabase();
        await addPeople(db, people);
        const run = doneIn(db);
        const model = simplest();
        for (const step of steps) {
          expect(await run(step)).toBe(model.run(step));
        }
        for (const name of people) {
          const left = await Effect.runPromise(leftOf(db, name));
          expect(left).toBe(model.left.get(name));
          const entries = await Effect.runPromise(
            entriesOf(db, name, { mostShown }),
          );
          expect(entries.length).toBeLessThanOrEqual(mostShown);
          // Fewer steps than a page shows of them make the whole of it.
          if (steps.length <= mostShown) {
            const sum = entries.reduce((all, one) => all + one.amountMicros, 0);
            expect(sum).toBe(left);
          }
        }
      },
    ),
    { numRuns: 100 },
  );
});

it("never spends the same credit twice, when all ask at once", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 9 }),
      fc.integer({ min: 0, max: 12 }),
      async (units, covered) => {
        const db = openDatabase();
        await addPeople(db, people);
        const cost = costOf("compute", units);
        await Effect.runPromise(
          addPayment(db, {
            ...{ session: "cs", payment: "pi", person: "ann" },
            micros: cost * covered + 1,
          }),
        );
        const exits = await Promise.all(
          Array.from({ length: 10 }, (_, at) =>
            Effect.runPromiseExit(
              takeCredit(db, {
                ...{ app: "fade", person: "ann", key: String(at) },
                ...{ meter: "compute", units },
              }),
            ),
          ),
        );
        expect(exits.filter(Exit.isSuccess)).toHaveLength(
          Math.min(10, covered),
        );
      },
    ),
    { numRuns: 30 },
  );
});

it("adds nothing for who has no account", async () => {
  const db = openDatabase();
  const paid = { session: "cs", payment: "pi", person: "gone", micros: 1 };
  expect(await Effect.runPromise(addPayment(db, paid))).toBe(false);
});
