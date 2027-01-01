import type { PhotoEdits, Stamp } from "./edits";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  commit,
  createEdits,
  currentFork,
  forkFrom,
  GlobalLayerId,
  history,
  PhotoEditsSchema,
  setParam,
  shownVersion,
  showVersion,
  switchFork,
} from "./edits";
import { addEdits, mergeEdits, sameEdits, sameHistory } from "./edits-merge";
import {
  exportedAt,
  isPinned,
  markExported,
  noteOn,
  pinVersion,
  writeNote,
  writeTitle,
} from "./marks";

/** Ids of its own for each device, and clocks that do not agree. */
function device(name: string, skew = 0): Stamp {
  let count = 0;
  return { id: () => `${name}${count++}`, now: () => skew + count };
}

const step = fc.record({
  kind: fc.constantFrom(
    "edit",
    "edit",
    "edit",
    "draft",
    "show",
    "fork",
    "switch",
    "pin",
    "unpin",
    "note",
    "title",
    "export",
  ),
  pick: fc.nat(20),
  value: fc.integer({ min: -4, max: 4 }),
});
type Step = typeof step extends fc.Arbitrary<infer A> ? A : never;
const steps = fc.array(step, { maxLength: 6 });

const at = <A>(items: readonly A[], index: number) =>
  items[index % items.length]!;

const expose = (edits: PhotoEdits, value: number) =>
  setParam(edits, GlobalLayerId, "light", "exposure", value);

function perform(edits: PhotoEdits, action: Step, stamp: Stamp): PhotoEdits {
  const { kind, pick, value } = action;
  switch (kind) {
    case "edit":
      return commit(expose(edits, value), stamp);
    case "draft":
      return expose(edits, value);
    case "show":
      return showVersion(edits, at(edits.versions, pick).id, stamp);
    case "fork":
      return forkFrom(edits, at(edits.versions, pick).id, stamp);
    case "switch":
      return switchFork(edits, at(edits.forks, pick).id, stamp);
    case "pin":
    case "unpin": {
      const { id } = at(edits.versions, pick);
      return pinVersion(edits, id, `${kind}ned`, stamp);
    }
    case "note":
      return writeNote(edits, at(edits.versions, pick).id, `${value}`, stamp);
    case "title":
      return writeTitle(edits, at(edits.versions, pick).id, `${value}`, stamp);
    case "export":
      return markExported(edits, at(edits.versions, pick).id, stamp.now());
  }
}

const work = (edits: PhotoEdits, todo: readonly Step[], stamp: Stamp) =>
  todo.reduce((all, action) => perform(all, action, stamp), edits);

/** Three devices that went on from the same edits, all saved. */
const devices = fc
  .record({
    before: steps,
    after: fc.tuple(steps, steps, steps),
    skews: fc.tuple(fc.nat(9), fc.nat(9), fc.nat(9)),
  })
  .map(({ before, after, skews }) => {
    const first = device("o");
    const shared = commit(work(createEdits(first), before, first), first);
    return after.map((todo, index) => {
      const stamp = device("abc"[index]!, skews[index]);
      return commit(work(shared, todo, stamp), stamp);
    }) as [PhotoEdits, PhotoEdits, PhotoEdits];
  });

const unused: Stamp = {
  id: () => expect.fail("Everything was saved"),
  now: () => 0,
};
const merge = (a: PhotoEdits, b: PhotoEdits) => mergeEdits(a, b, unused);

const leadsTo = (edits: PhotoEdits, head: string) =>
  edits.forks.some((fork) =>
    history({ ...edits, fork: fork.id }).some(({ id }) => id === head),
  );

describe("mergeEdits", () => {
  it("gives the same history whoever merges, and in any order", async () => {
    await fc.assert(
      fc.property(devices, ([a, b, c]) => {
        expect(sameHistory(merge(a, b), merge(b, a))).toBe(true);
        expect(sameHistory(merge(merge(a, b), c), merge(a, merge(b, c)))).toBe(
          true,
        );
        const all = merge(merge(a, b), c);
        expect(sameHistory(merge(all, b), all)).toBe(true);
        expect(sameHistory(merge(a, a), a)).toBe(true);
      }),
    );
  });

  it("loses no version, and leaves each line in a fork", async () => {
    await fc.assert(
      fc.property(devices, ([a, b]) => {
        const merged = merge(a, b);
        expect(Schema.is(PhotoEditsSchema)(merged)).toBe(true);
        const ids = new Set(merged.versions.map(({ id }) => id));
        for (const { versions, forks } of [a, b]) {
          if (versions.length === 1) continue;
          expect(versions.every(({ id }) => ids.has(id))).toBe(true);
          expect(forks.every(({ head }) => leadsTo(merged, head))).toBe(true);
        }
      }),
    );
  });

  it("lets the last thing said of a version count, on both sides", async () => {
    const turns = fc.array(
      fc.record({
        who: fc.nat(1),
        state: fc.constantFrom("pinned" as const, "unpinned" as const),
        text: fc.string(),
      }),
      { minLength: 1, maxLength: 6 },
    );
    await fc.assert(
      fc.property(turns, fc.nat(99), (all, skew) => {
        // The clock of one of them is ahead.
        const stamps = [device("a"), device("b", skew)];
        const shared = createEdits(device("o"));
        const { id } = shared.versions[0]!;
        const local = [shared, shared];
        for (const { who, state, text } of all) {
          const pinned = pinVersion(local[who]!, id, state, stamps[who]!);
          local[who] = writeNote(pinned, id, text, stamps[who]!);
          // Each hears of it, and has what it had before too.
          local[1 - who] = merge(local[1 - who]!, local[who]);
          local[who] = merge(local[who], local[1 - who]!);
        }
        const last = all.at(-1)!;
        for (const edits of local) {
          expect(isPinned(edits, id)).toBe(last.state === "pinned");
          expect(noteOn(edits, id)).toBe(last.text);
        }
      }),
    );
  });

  it("knows the latest export of either side", async () => {
    await fc.assert(
      fc.property(devices, ([a, b]) => {
        const merged = merge(a, b);
        for (const { id } of merged.versions) {
          const times = [a, b].flatMap((side) => exportedAt(side, id) ?? []);
          expect(exportedAt(merged, id)).toBe(
            times.length > 0 ? Math.max(...times) : undefined,
          );
        }
      }),
    );
  });

  it("only moves forward on the line that is on screen", async () => {
    await fc.assert(
      fc.property(devices, ([a, b]) => {
        fc.pre(a.versions.length > 1);
        const merged = merge(a, b);
        const { head } = currentFork(a);
        expect(history(merged).some(({ id }) => id === head)).toBe(true);
        expect(merged.draft).toEqual(shownVersion(merged).stack);
        // Someone who looks at an older version goes on seeing it.
        expect(merged.shown).toBe(a.shown);
      }),
    );
  });

  it("settles when devices take turns with one shared copy", async () => {
    const turns = fc.array(fc.record({ who: fc.nat(2), todo: steps }), {
      maxLength: 8,
    });
    await fc.assert(
      fc.property(turns, (all) => {
        const stamps = ["a", "b", "c"].map((name) => device(name));
        const local = stamps.map((stamp) => createEdits(stamp));
        let shared: PhotoEdits | undefined;
        const sync = (who: number) => {
          if (shared)
            local[who] = mergeEdits(local[who]!, shared, stamps[who]!);
          else local[who] = commit(local[who]!, stamps[who]!);
          shared = local[who];
        };
        for (const { who, todo } of all) {
          local[who] = work(local[who]!, todo, stamps[who]!);
          sync(who);
        }
        for (const who of [0, 1, 2, 0, 1, 2]) sync(who);
        for (const edits of local) {
          expect(sameHistory(edits, shared!)).toBe(true);
        }
      }),
    );
  });

  it("makes one fork of a line, however much longer it gets", () => {
    const first = device("o");
    const shared = createEdits(first);
    const [me, you] = [device("a"), device("b", 5)];
    let mine = commit(expose(shared, 1), me);
    let yours = commit(expose(shared, 2), you);
    for (const value of [3, 4, 5]) {
      mine = merge(mine, yours);
      yours = commit(expose(merge(yours, mine), value), you);
    }
    const { forks } = merge(mine, yours);
    expect(forks.map(({ name }) => name)).toEqual([
      "Main",
      "Main: Exposure 2.00",
    ]);
  });

  it("saves what is not a version yet", () => {
    const stamp = device("a");
    const shared = createEdits(device("o"));
    const theirs = commit(expose(shared, 1), device("b"));
    const merged = mergeEdits(expose(shared, 2), theirs, stamp);
    expect(merged.versions).toHaveLength(3);
    expect(merged.draft).toEqual(expose(shared, 2).draft);
  });

  it("makes no second version of what they made one of already", async () => {
    await fc.assert(
      fc.property(steps, fc.integer({ min: 5, max: 9 }), (list, value) => {
        const here = device("a");
        const before = work(createEdits(here), list, here);
        const saved = switchFork(before, before.fork, here);
        const mine = expose(saved, value);
        const theirs = commit(mine, device("b", 99));
        const all = merge(mine, theirs);
        expect(sameHistory(all, theirs)).toBe(true);
        expect(all.draft).toEqual(mine.draft);
      }),
    );
  });

  it("takes their edits when mine has none, although I opened it", () => {
    const theirs = commit(expose(createEdits(device("b")), 1), device("c"));
    const merged = merge(createEdits(device("a")), theirs);
    expect(merged).toEqual(theirs);
  });
});

describe("addEdits", () => {
  const nonzero = fc.integer({ min: 5, max: 9 });

  it("leaves a draft as it is, unless there is something new", async () => {
    await fc.assert(
      fc.property(steps, nonzero, (list, value) => {
        const here = device("a");
        const saved = list.reduce(
          (edits, action) => commit(perform(edits, action, here), here),
          createEdits(here),
        );
        const mine = expose(saved, value);
        expect(addEdits(mine, saved, here)).toBe(mine);
        expect(sameHistory(mine, saved)).toBe(true);
        expect(sameEdits(mine, saved)).toBe(saved.shown !== undefined);

        // A version of elsewhere comes in, and the draft is not lost to it.
        const theirs = commit(expose(saved, value + 9), device("b", 99));
        const all = addEdits(mine, theirs, here);
        const stacks = all.versions.map(({ stack }) => stack);
        expect(stacks).toContainEqual(mine.draft);
        expect(stacks).toContainEqual(theirs.draft);
      }),
    );
  });

  it("takes a draft over where nothing was done yet", async () => {
    await fc.assert(
      fc.property(nonzero, (value) => {
        const theirs = expose(createEdits(device("b")), value);
        const all = addEdits(createEdits(device("a")), theirs, device("a", 9));
        expect(all.draft).toEqual(theirs.draft);
      }),
    );
  });
});
