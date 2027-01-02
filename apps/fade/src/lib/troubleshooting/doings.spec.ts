import type { Note } from "./record";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { troubles } from "../../testings/trouble";
import { makeDoings } from "./doings";

const most = 3;
const ids = fc.constantFrom("a", "b", "c");
const notes: fc.Arbitrary<Note> = fc.oneof(
  ids.map((id): Note => ({ ...{ _tag: "started", id, name: id, since: 0 } })),
  ids.map((id): Note => ({
    ...{ _tag: "ended", id, at: 1, ending: { _tag: "done" } },
  })),
  troubles.map((trouble): Note => ({ _tag: "trouble", trouble })),
);
const all = fc.array(notes, { maxLength: 20 });

/** What is still going on after these, by its id. */
const runningAfter = (told: readonly Note[]) =>
  told.reduce((running, next) => {
    if (next._tag === "started") running.add(next.id);
    if (next._tag === "ended") running.delete(next.id);
    return running;
  }, new Set<string>());

const wrongIn = (told: readonly Note[]) =>
  told.filter(({ _tag }) => _tag === "trouble");

it("first tells who listens what runs and what went wrong, then all", async () => {
  await fc.assert(
    fc.property(all, all, (before, after) => {
      const doings = makeDoings({ troubles: most });
      before.forEach(doings.note);
      const heard: Note[] = [];
      doings.listen((next) => heard.push(next));
      const first = heard.splice(0);
      expect(runningAfter(first)).toEqual(runningAfter(before));
      expect(wrongIn(first)).toEqual(wrongIn(before).slice(-most));
      expect(first).toHaveLength(
        runningAfter(first).size + wrongIn(first).length,
      );

      after.forEach(doings.note);
      expect(heard).toEqual(after);
    }),
  );
});

it("tells what went wrong once, and nothing to who stopped", async () => {
  await fc.assert(
    fc.property(all, all, all, (before, during, after) => {
      const doings = makeDoings({ troubles: most });
      before.forEach(doings.note);
      const heard: Note[] = [];
      const stop = doings.listen((next) => heard.push(next));
      during.forEach(doings.note);
      stop();
      const sofar = [...heard];
      after.forEach(doings.note);
      expect(heard).toEqual(sofar);

      const again: Note[] = [];
      doings.listen((next) => again.push(next));
      expect(wrongIn(again)).toEqual(wrongIn(after).slice(-most));
    }),
  );
});
