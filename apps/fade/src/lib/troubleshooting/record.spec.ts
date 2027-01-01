import type { RecordPolicy } from "../policy";
import type { Ending, Note, RecordOfFade } from "./record";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../../testings/policy";
import { troubles } from "../../testings/trouble";
import { emptyRecord, note, oldestOf, paceOf, spreadOf } from "./record";

const names = fc.constantFrom("render", "load", "thumbnail");
const time = fc.integer({ min: 0, max: 1e6 });
const endings: fc.Arbitrary<Ending> = fc.oneof(
  fc.constant<Ending>({ _tag: "done" }),
  fc.constant<Ending>({ _tag: "stopped" }),
  fc.record({
    _tag: fc.constant("failed" as const),
    name: fc.constantFrom("DrawFailed", "NoGpu"),
  }),
);
const drags = fc
  .array(fc.integer({ min: 1, max: 5000 }), { minLength: 1, maxLength: 50 })
  .map((gaps) => ({
    frames: gaps.length,
    lasted: gaps.reduce((sum, gap) => sum + gap, 0),
    longest: Math.max(...gaps),
    gaps,
  }));

const run = (
  notes: readonly Note[],
  from = emptyRecord,
  most = usual.page.record,
): RecordOfFade =>
  notes.reduce((record, next) => note(record, next, most), from);

/** Kept with a limit of its own. */
const runWith = (most: Partial<RecordPolicy>, notes: readonly Note[]) =>
  run(notes, emptyRecord, { ...usual.page.record, ...most });
const limit = fc.integer({ min: 1, max: 30 });

const requests = fc.array(
  fc.record({
    ...{ name: names, since: time, took: time },
    // Workers answer in any order.
    rank: fc.nat(),
    ending: fc.option(endings, { nil: undefined }),
  }),
  { maxLength: 40 },
);

describe("work", () => {
  it("is counted once it ended, and runs until then", async () => {
    await fc.assert(
      fc.property(requests, (all) => {
        const asked = all.map((request, index) => ({
          ...{
            ...request,
            id: String(index),
            at: request.since + request.took,
          },
        }));
        const ends = [...asked]
          .sort((a, b) => a.rank - b.rank)
          .flatMap(({ id, at, ending }) =>
            ending ? [{ _tag: "ended" as const, id, at, ending }] : [],
          );
        const { work, running } = run([
          ...asked.map(({ id, name, since }) => ({
            ...{ _tag: "started" as const, id, name, since },
          })),
          ...ends,
        ]);

        expect([...running.keys()]).toEqual(
          asked.filter(({ ending }) => !ending).map(({ id }) => id),
        );
        for (const name of ["render", "load", "thumbnail"]) {
          const tagged = (tag: Ending["_tag"]) =>
            asked.filter(
              (one) => one.name === name && one.ending?._tag === tag,
            );
          const [done, failed] = [tagged("done"), tagged("failed")];
          const made = work.get(name);
          expect(made?.count ?? 0).toBe(done.length + failed.length);
          expect(made?.failed ?? 0).toBe(failed.length);
          expect([...(made?.took ?? [])].sort((a, b) => a - b)).toEqual(
            done.map(({ took }) => took).sort((a, b) => a - b),
          );
        }
      }),
    );
  });

  it("keeps the last times only", async () => {
    await fc.assert(
      fc.property(limit, fc.array(time, { maxLength: 60 }), (most, times) => {
        const { work } = runWith(
          { times: most },
          times.flatMap((took, id): Note[] => [
            { _tag: "started", id: String(id), name: "render", since: 0 },
            {
              ...{ _tag: "ended", id: String(id), at: took },
              ending: { _tag: "done" },
            },
          ]),
        );
        expect(work.get("render")?.took ?? []).toEqual(times.slice(-most));
      }),
    );
  });

  it("remembers when the last ones were, however they ended", async () => {
    await fc.assert(
      fc.property(
        limit,
        fc.array(fc.tuple(names, time, time, endings), { maxLength: 60 }),
        (most, all) => {
          const { past } = runWith(
            { past: most },
            all.flatMap(([name, since, took, ending], index): Note[] => {
              const id = String(index);
              return [
                { _tag: "started", id, name, since },
                { _tag: "ended", id, at: since + took, ending },
              ];
            }),
          );
          expect(past).toEqual(
            all.slice(-most).map(([name, since, took, ending]) => ({
              ...{ name, since, until: since + took, ending: ending._tag },
            })),
          );
        },
      ),
    );
  });

  it("ignores an end without a start", async () => {
    await fc.assert(
      fc.property(fc.string(), time, endings, (id, at, ending) => {
        expect(
          note(
            emptyRecord,
            { _tag: "ended", id, at, ending },
            usual.page.record,
          ),
        ).toBe(emptyRecord);
      }),
    );
  });
});

it("forgets all but what runs when it is cleared", async () => {
  await fc.assert(
    fc.property(troubles, drags, names, time, (trouble, drag, name, since) => {
      const { running, ...rest } = run([
        { _tag: "trouble", trouble },
        { _tag: "dragged", drag },
        { _tag: "started", id: "one", name, since },
        { _tag: "clear" },
      ]);
      expect({ ...rest, running: new Map() }).toEqual(emptyRecord);
      expect([...running.values()]).toEqual([{ name, since }]);
    }),
  );
});

it("keeps all but what runs when nobody hears how that goes on", async () => {
  await fc.assert(
    fc.property(troubles, drags, names, time, (trouble, drag, name, since) => {
      const before = run([
        { _tag: "trouble", trouble },
        { _tag: "dragged", drag },
      ]);
      const after = run([
        { _tag: "trouble", trouble },
        { _tag: "dragged", drag },
        { _tag: "started", id: "one", name, since },
        { _tag: "left" },
      ]);
      expect(after).toEqual(before);
    }),
  );
});

it("has a median that half are over and half are under", async () => {
  await fc.assert(
    fc.property(fc.array(time, { minLength: 1 }), (times) => {
      const { median, slowest } = spreadOf(times)!;
      const half = Math.floor(times.length / 2);
      expect(times).toContain(median);
      expect(slowest).toBe(Math.max(...times));
      expect(times.filter((one) => one < median).length).toBeLessThanOrEqual(
        half,
      );
      expect(times.filter((one) => one > median).length).toBeLessThanOrEqual(
        half,
      );
    }),
  );
  expect(spreadOf([])).toBeNull();
});

it("finds the pace of the last drags between their slowest and fastest", async () => {
  await fc.assert(
    fc.property(
      limit,
      fc.array(drags, { minLength: 1, maxLength: 40 }),
      (most, all) => {
        const kept = runWith(
          { drags: most },
          all.map((drag) => ({ _tag: "dragged", drag })),
        ).drags;
        expect(kept).toEqual(all.slice(-most));
        const { framesPerSecond, longest } = paceOf(kept)!;
        const paces = kept.map(
          ({ frames, lasted }) => (frames * 1000) / lasted,
        );
        expect(framesPerSecond).toBeGreaterThanOrEqual(
          Math.min(...paces) - 1e-6,
        );
        expect(framesPerSecond).toBeLessThanOrEqual(Math.max(...paces) + 1e-6);
        expect(longest).toBe(Math.max(...kept.map((drag) => drag.longest)));
      },
    ),
  );
  expect(paceOf([])).toBeNull();
});

it("knows what has been running the longest", async () => {
  await fc.assert(
    fc.property(fc.array(time), (starts) => {
      const running = new Map(
        starts.map((since, id) => [String(id), { name: "load", since }]),
      );
      expect(oldestOf(running)?.since).toBe(
        starts.length > 0 ? Math.min(...starts) : undefined,
      );
    }),
  );
});
