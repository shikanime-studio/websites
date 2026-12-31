import type { Memory } from "./memory";
import { Day } from "@shikanime-studio/std";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { day } from "../testings/changes";
import { dayHere, isInvited, visit } from "./memory";

const memory: fc.Arbitrary<Memory> = fc.oneof(
  fc.constant({ _tag: "New" as const }),
  fc.constant({ _tag: "Settled" as const }),
  day.map((on) => ({ _tag: "Seen" as const, on })),
);

describe("the invitation", () => {
  it("never comes on the day of the first visit", async () => {
    await fc.assert(
      fc.property(day, (today) => {
        expect(isInvited(visit({ _tag: "New" }, today), today)).toBe(false);
      }),
    );
  });

  it("comes on every later day, until there is an answer", async () => {
    await fc.assert(
      fc.property(day, day, (one, other) => {
        fc.pre(one !== other);
        const [first, later] = one < other ? [one, other] : [other, one];
        expect(isInvited(visit({ _tag: "New" }, first), later)).toBe(true);
        expect(isInvited({ _tag: "Settled" }, later)).toBe(false);
      }),
    );
  });

  it("keeps what was remembered, however often they come", async () => {
    await fc.assert(
      fc.property(memory, day, day, (before, today, later) => {
        const once = visit(before, today);
        expect(visit(once, later)).toBe(once);
      }),
    );
  });
});

it("writes any moment as a day of the calendar", async () => {
  await fc.assert(
    fc.property(
      fc.date({
        min: new Date("0001-01-02"),
        max: new Date("9999-12-30"),
        noInvalidDate: true,
      }),
      (now) => {
        expect(Day.isDay(dayHere(now))).toBe(true);
      },
    ),
  );
});
