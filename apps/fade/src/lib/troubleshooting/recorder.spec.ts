import type { Note } from "./record";
import * as fc from "fast-check";
import { beforeEach, expect, it, vi } from "vitest";
import { troubles } from "../../testings/trouble";
import { makeRecorder, RunningKey } from "./recorder";

beforeEach(() => sessionStorage.clear());

const visit = () => makeRecorder(sessionStorage, () => 1);
const started = (name: string, index: number): Note => ({
  ...{ _tag: "started", id: String(index), name, since: 0 },
});
const names = fc.uniqueArray(fc.constantFrom("render", "load", "export"), {
  minLength: 1,
});

it("still has what went wrong after a reload", async () => {
  await fc.assert(
    fc.property(fc.array(troubles, { maxLength: 10 }), (all) => {
      sessionStorage.clear();
      const first = visit();
      for (const trouble of all) first.note({ _tag: "trouble", trouble });
      first.rest();
      expect(visit().record().troubles).toEqual(first.record().troubles);
    }),
  );
});

it("tells once what a tab that ended was doing", async () => {
  await fc.assert(
    fc.property(names, (running) => {
      sessionStorage.clear();
      const first = visit();
      running.forEach((name, index) => first.note(started(name, index)));

      const [crash, ...others] = visit().record().troubles;
      expect(crash?.where).toBe(running.join(", "));
      expect(others).toEqual([]);
      expect(visit().record().troubles).toHaveLength(1);
    }),
  );
});

it("takes a page that was left, or had nothing to do, for no crash", async () => {
  await fc.assert(
    fc.property(names, fc.boolean(), (running, isLeft) => {
      sessionStorage.clear();
      const first = visit();
      running.forEach((name, index) => first.note(started(name, index)));
      if (isLeft) first.rest();
      else {
        running.forEach((_, index) =>
          first.note({
            ...{ _tag: "ended", id: String(index), at: 1 },
            ending: { _tag: "done" },
          }),
        );
      }
      expect(sessionStorage.getItem(RunningKey)).toBeNull();
      expect(visit().record().troubles).toEqual([]);
    }),
  );
});

it("works without storage", async () => {
  const refuse = () => {
    throw new DOMException("No", "SecurityError");
  };
  const blocked: Storage = {
    ...{ length: 0, clear: refuse, key: refuse },
    ...{ getItem: refuse, setItem: refuse, removeItem: refuse },
  };
  await fc.assert(
    fc.property(troubles, names, (trouble, running) => {
      const recorder = makeRecorder(blocked, () => 1);
      const heard = vi.fn();
      const stop = recorder.listen(heard);
      recorder.note({ _tag: "trouble", trouble });
      running.forEach((name, index) => recorder.note(started(name, index)));
      recorder.rest();
      expect(heard).toHaveBeenCalledTimes(1 + running.length);
      expect(recorder.record().troubles).toEqual([trouble]);

      stop();
      recorder.note({ _tag: "clear" });
      expect(heard).toHaveBeenCalledTimes(1 + running.length);
    }),
  );
});
