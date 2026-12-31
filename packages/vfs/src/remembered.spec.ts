import type { ReadError } from "./errors";
import type { Vfs } from "./vfs";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { Denied, Unavailable } from "./errors";
import { makeMemory } from "./memory";
import { makeRemembered } from "./remembered";
import { describeLaws } from "./testings/laws";
import { contentsOf } from "./vfs";

type Place = typeof Vfs.Service;

describeLaws(
  "files whose folders are remembered",
  Effect.gen(function* () {
    return makeRemembered(yield* makeMemory, yield* makeMemory);
  }),
);

describe("makeRemembered", () => {
  it("lists what it saw while there is no network, also on the next visit", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      let fails: ReadError | null = null;
      const orFail = <A, E>(run: Effect.Effect<A, E>) =>
        Effect.suspend((): Effect.Effect<A, E | ReadError> =>
          fails ? Effect.fail(fails) : run,
        );
      const far: Place = {
        ...there,
        list: (id) => orFail(there.list(id)),
        stat: (id) => orFail(there.stat(id)),
      };
      const { id: shoot } = yield* there.makeFolder(there.root, "shoot");
      const { id: other } = yield* there.makeFolder(there.root, "other");
      const contents = contentsOf(new Blob(["one"]));
      yield* there.create({ folder: shoot, name: "a.jpg", ...contents });
      const first = makeRemembered(far, near);
      yield* first.list(shoot);
      yield* there.create({ folder: shoot, name: "b.jpg", ...contents });
      yield* first.list(shoot);
      // What it does itself, it knows without another look.
      const own = { folder: shoot, name: "c.jpg", ...contents };
      const { id: gone } = yield* first.create({ ...own, name: "d.jpg" });
      const { id: written } = yield* first.create(own);
      yield* first.replace(written, contentsOf(new Blob(["two"])));
      yield* first.remove(gone);
      const seen = yield* there.list(shoot);
      expect(seen).toHaveLength(3);

      const away = new Unavailable({ message: "No network" });
      fails = away;
      const next = makeRemembered(far, near);
      expect(yield* Effect.flip(next.stat(seen[0]!.id))).toBe(away);
      expect(yield* next.list(shoot)).toEqual(seen);
      expect(yield* next.stat(seen[0]!.id)).toEqual(seen[0]);
      // It does not say that a folder is empty when it can't know.
      expect(yield* Effect.flip(next.list(other))).toBe(away);
      // Someone who may not look gets a no.
      fails = new Denied();
      expect(yield* Effect.flip(next.list(shoot))).toBe(fails);
      // What they saw before goes with it.
      fails = away;
      expect(yield* Effect.flip(next.list(shoot))).toBe(away);
      expect(yield* near.list(near.root)).toEqual([]);
    }).pipe(Effect.runPromise));
});
