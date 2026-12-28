import type { Seats } from "./seats";
import { GivenRoleSchema } from "@shikanime-studio/app/access/project-roles";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { changesBetween, readSeats, writeSeats } from "./seats";

// Few people, so that both sides often have the same ones.
const person = fc.constantFrom("a", "b", "c", "d", "__proto__");
const role = fc.constantFrom(...GivenRoleSchema.literals);
const seats: fc.Arbitrary<Seats> = fc
  .uniqueArray(fc.tuple(person, role), { selector: ([id]) => id })
  .map((each) => new Map(each));

describe("changesBetween", () => {
  it("leads from one to the other", async () => {
    await fc.assert(
      fc.property(seats, seats, (from, to) => {
        const now = new Map(from);
        for (const { person, role } of changesBetween(from, to)) {
          if (role === null) now.delete(person);
          else now.set(person, role);
        }
        expect(new Map([...now].sort())).toEqual(new Map([...to].sort()));
      }),
    );
  });

  it("changes nobody twice, and nobody who is right already", async () => {
    await fc.assert(
      fc.property(seats, seats, (from, to) => {
        const changes = changesBetween(from, to);
        const changed = changes.map(({ person }) => person);
        expect(new Set(changed).size).toBe(changed.length);
        for (const { person, role } of changes) {
          expect(from.get(person) ?? null).not.toBe(role);
        }
        expect(changesBetween(from, from)).toEqual([]);
      }),
    );
  });
});

describe("the seats that are kept", () => {
  it("are read as they were written", async () => {
    await fc.assert(
      fc.property(seats, (kept) => {
        expect(readSeats(writeSeats(kept))).toEqual(kept);
      }),
    );
  });

  it("are nobody when they make no sense", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (text) => {
        fc.pre(!/^\s*\[\s*(?:\]|\[)/.test(text));
        expect(readSeats(text).size).toBe(0);
      }),
    );
  });
});
