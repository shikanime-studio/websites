import type { Flag } from "../ratings/ratings";
import type { Marks, Round, Verdict } from "./rounds";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dealGroup, dealTwo, goOn, judge, sift, takeBack } from "./rounds";

interface Photo {
  readonly key: string;
}
const pool = fc
  .uniqueArray(fc.string({ minLength: 1 }), { maxLength: 12 })
  .map((keys) => keys.map((key): Photo => ({ key })));
/** What is said of each table, by how many photos wait then. */
const verdicts = fc.func(
  fc.constantFrom<Verdict>("first", "second", "both", "neither"),
);

/** Applies an outcome, as the ratings of the photos would. */
function play(
  start: Round<Photo>,
  next: (round: Round<Photo>) => Parameters<typeof goOn<Photo>>[1],
) {
  const marks = new Map<string, Flag>();
  const seen: Round<Photo>[] = [start];
  const states: Marks[] = [new Map()];
  for (let round = start; round.front.length > 0;) {
    const outcome = next(round);
    round = goOn(round, outcome, (key) => marks.get(key) ?? "unmarked");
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

describe("judge", () => {
  it("marks every photo once, but for one that no other is left for", async () => {
    await fc.assert(
      fc.property(pool, verdicts, (photos, said) => {
        const played = play(dealTwo(photos), (round) => {
          expect(round.front).toHaveLength(2);
          const outcome = judge(round, said(round.waiting.length));
          for (const key of outcome.marks.keys())
            expect(round.front.map((one) => one.key)).toContain(key);
          return outcome;
        });
        expect(photos.length - played.marks.size).toBeLessThanOrEqual(1);
        expectWayBack(played);
      }),
    );
  });

  it("picks the best alone, wherever it is, when one always wins", async () => {
    await fc.assert(
      fc.property(pool, fc.nat(), (photos, at) => {
        fc.pre(photos.length > 1);
        const best = photos[at % photos.length]!.key;
        const { marks } = play(dealTwo(photos), (round) =>
          judge(round, round.front[1]!.key === best ? "second" : "first"),
        );
        const picked = [...marks].filter(([, flag]) => flag === "picked");
        expect(picked).toEqual([[best, "picked"]]);
      }),
    );
  });

  it("keeps the photo that stays on its side", async () => {
    await fc.assert(
      fc.property(pool, verdicts, (photos, said) => {
        play(dealTwo(photos), (round) => {
          const verdict = said(round.waiting.length);
          const outcome = judge(round, verdict);
          const { front } = outcome.table;
          if (front.length > 0 && verdict === "first")
            expect(front[0]).toBe(round.front[0]);
          if (front.length > 0 && verdict === "second")
            expect(front[1]).toBe(round.front[1]);
          return outcome;
        });
      }),
    );
  });
});

describe("sift", () => {
  it("rejects what was dropped and picks the rest, each photo once", async () => {
    const sets = fc.func(fc.option(fc.nat({ max: 3 }), { nil: undefined }));
    await fc.assert(
      fc.property(pool, sets, fc.func(fc.boolean()), (photos, setOf, drops) => {
        const played = play(dealGroup(photos, setOf), (round) => {
          const dropped = round.front.filter(({ key }) => drops(key));
          return sift(round, new Set(dropped.map(({ key }) => key)), setOf);
        });
        expect(played.marks).toEqual(
          new Map(
            photos.map(({ key }) => [key, drops(key) ? "rejected" : "picked"]),
          ),
        );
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
