import type { Flag } from "../ratings/ratings";
import type { Marks, Round } from "./rounds";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  answerOfGroup,
  answerOfTwo,
  dealGroup,
  dealTwo,
  goOn,
  keepRest,
  takeBack,
  turnTo,
} from "./rounds";

interface Photo {
  readonly key: string;
}
const pool = fc
  .uniqueArray(fc.string({ minLength: 1 }), { maxLength: 12 })
  .map((keys) => keys.map((key): Photo => ({ key })));
/** Which photo in front something is said of, and what. */
const sayings = fc.func(
  fc.record({
    at: fc.nat(),
    flag: fc.constantFrom<Flag>("picked", "rejected"),
  }),
);
const sets = fc.func(fc.option(fc.nat({ max: 3 }), { nil: undefined }));
const keysOf = (photos: readonly Photo[]) => photos.map(({ key }) => key);

/** Applies an outcome, as the ratings of the photos would. */
function play(
  start: Round<Photo>,
  next: (
    round: Round<Photo>,
    markOf: (key: string) => Flag,
  ) => Parameters<typeof goOn<Photo>>[1],
) {
  const marks = new Map<string, Flag>();
  const markOf = (key: string) => marks.get(key) ?? "unmarked";
  const seen: Round<Photo>[] = [start];
  const states: Marks[] = [new Map()];
  for (let round = start; round.front.length > 0;) {
    const outcome = next(round, markOf);
    round = goOn(round, outcome, markOf);
    for (const [key, flag] of outcome.marks) marks.set(key, flag);
    seen.push(round);
    states.push(new Map(marks));
  }
  return { marks, seen, states };
}

/** All the way back, with each table and all marks as they were. */
function expectWayBack({ marks, seen, states }: ReturnType<typeof play>) {
  let round = seen.at(-1)!;
  for (let at = seen.length - 2; at >= 0; at--) {
    const back = takeBack(round)!;
    round = back.round;
    for (const [key, flag] of back.marks) marks.set(key, flag);
    expect(round).toEqual(seen[at]);
    const known = [...marks].filter(([, flag]) => flag !== "unmarked");
    expect(new Map(known)).toEqual(states[at]);
  }
  expect(takeBack(round)).toBeNull();
}

describe("answerOfTwo", () => {
  it("gives the place of a marked photo to the next, and no other", async () => {
    await fc.assert(
      fc.property(pool, sayings, (photos, said) => {
        const played = play(dealTwo(photos), (round) => {
          const { at, flag } = said(round.waiting.length, round.front.length);
          const place = at % round.front.length;
          const { key } = round.front[place]!;
          const outcome = answerOfTwo(round, key, flag);
          const { front, waiting } = outcome.table;
          expect([...outcome.marks]).toEqual([[key, flag]]);
          const [next] = round.waiting;
          expect(front).toEqual([
            ...round.front.slice(0, place),
            ...(next ? [next] : []),
            ...round.front.slice(place + 1),
          ]);
          expect(waiting).toEqual(round.waiting.slice(1));
          return outcome;
        });
        expect(new Set(played.marks.keys())).toEqual(new Set(keysOf(photos)));
        expectWayBack(played);
      }),
    );
  });
});

describe("answerOfGroup", () => {
  it("shows a group until each has its mark, and then the next", async () => {
    await fc.assert(
      fc.property(pool, sets, sayings, (photos, setOf, said) => {
        const played = play(dealGroup(photos, setOf), (round) => {
          const { at, flag } = said(round.waiting.length, round.answered.size);
          const { key } = round.front[at % round.front.length]!;
          const outcome = answerOfGroup(round, key, flag, setOf);
          const answered = new Set([...round.answered, key]);
          if (answered.size < round.front.length) {
            expect(outcome.table.front).toEqual(round.front);
            // The keys are for one that still has to be marked.
            expect(answered).not.toContain(round.front[outcome.table.at]!.key);
          } else {
            expect(keysOf(outcome.table.front)).not.toContain(key);
          }
          // Who only ever says the same thing would never be done.
          return answered.size === round.answered.size
            ? keepRest(round, () => "unmarked", setOf)
            : outcome;
        });
        expect(new Set(played.marks.keys())).toEqual(new Set(keysOf(photos)));
        expectWayBack(played);
      }),
    );
  });

  it("shows those together that are alike", async () => {
    await fc.assert(
      fc.property(pool, (photos) => {
        const setOf = (key: string) => key.length;
        const { front } = dealGroup(photos, setOf);
        const alike = photos.filter(
          ({ key }) => setOf(key) === setOf(photos[0]!.key),
        );
        if (alike.length > 1)
          expect(alike).toEqual(expect.arrayContaining([...front]));
      }),
    );
  });
});

describe("keepRest", () => {
  it("picks those that are not rejected, each photo once", async () => {
    await fc.assert(
      fc.property(pool, sets, fc.func(fc.boolean()), (photos, setOf, drops) => {
        const { marks } = play(dealGroup(photos, setOf), (round) =>
          keepRest(
            round,
            (key) => (drops(key) ? "rejected" : "unmarked"),
            setOf,
          ),
        );
        expect(new Set(marks.keys())).toEqual(
          new Set(keysOf(photos).filter((key) => !drops(key))),
        );
        expect([...marks.values()]).not.toContain("rejected");
      }),
    );
  });
});

describe("a mark that is taken away", () => {
  it("leaves the same photos in front, in both ways", async () => {
    await fc.assert(
      fc.property(pool, sets, fc.nat(), (photos, setOf, at) => {
        fc.pre(photos.length > 0);
        const two = dealTwo(photos);
        const group = dealGroup(photos, setOf);
        const one = two.front[at % two.front.length]!.key;
        const other = group.front[at % group.front.length]!.key;
        expect(answerOfTwo(two, one, "unmarked").table.front).toEqual(
          two.front,
        );
        const after = answerOfGroup(group, other, "unmarked", setOf).table;
        expect(after.front).toEqual(group.front);
        expect(after.answered).not.toContain(other);
      }),
    );
  });
});

describe("turnTo", () => {
  it("never leaves the photos in front", async () => {
    await fc.assert(
      fc.property(pool, sets, fc.integer(), (photos, setOf, to) => {
        fc.pre(photos.length > 0);
        const table = turnTo(dealGroup(photos, setOf), to);
        expect(table.front[table.at]).toBeDefined();
      }),
    );
  });
});
