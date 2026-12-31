import type { Vfs } from "./vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Denied, Unavailable } from "./errors";
import { makeMemory } from "./memory";
import {
  copiesTier,
  forgetRead,
  forgetWaiting,
  openNear,
  waitingHere,
} from "./near";
import { fakeDirectory } from "./testings/directory";
import { makeTiers } from "./tiers";
import { contentsOf } from "./vfs";

type Place = typeof Vfs.Service;

/** A browser that keeps things from one visit to the next. */
const newBrowser = () => {
  const root = fakeDirectory();
  vi.stubGlobal("navigator", { storage: { getDirectory: async () => root } });
};
beforeEach(newBrowser);
afterEach(() => vi.unstubAllGlobals());

const room = 1024 ** 2;
const visit = Effect.fnUntraced(function* (far: Place, name: string) {
  const tiers = yield* makeTiers([copiesTier(name, room)]);
  return yield* openNear({ far, name, tiers });
});

/** A drive that can be out of reach, or shut. */
const drive = Effect.map(makeMemory, (place) => {
  const state: { error: Denied | Unavailable | null } = { error: null };
  const ask = <A, E>(run: Effect.Effect<A, E>) =>
    Effect.suspend((): Effect.Effect<A, E | Denied | Unavailable> =>
      state.error ? Effect.fail(state.error) : run,
    );
  const far: Place = {
    ...place,
    list: (id) => ask(place.list(id)),
    stat: (id) => ask(place.stat(id)),
    file: (id) => ask(place.file(id)),
    create: (file) => ask(place.create(file)),
    makeFolder: (folder, name) => ask(place.makeFolder(folder, name)),
  };
  return { far, state, there: place };
});

const away = new Unavailable({ message: "No network" });
const text = (file: File | null) =>
  file === null ? Effect.succeed(null) : Effect.promise(() => file.text());
const person = fc.stringMatching(/^[a-z]{1,8}$/);
const file = fc.record({
  name: fc.stringMatching(/^[a-z]{1,8}\.txt$/),
  text: fc.string({ minLength: 1 }),
});
const files = fc.uniqueArray(file, {
  minLength: 1,
  maxLength: 4,
  selector: ({ name }) => name,
});
const put = (
  { vfs }: { vfs: Place },
  { name, text }: { name: string; text: string },
  folder = vfs.root,
) => vfs.create({ folder, name, ...contentsOf(new Blob([text])) });

describe("a drive with what is kept of it here", () => {
  it("has the files that were kept, and no other, without a network", () =>
    fc.assert(
      fc.asyncProperty(person, files, fc.nat(), (name, files, pick) =>
        Effect.gen(function* () {
          newBrowser();
          const { far, state, there } = yield* drive;
          for (const file of files) yield* put({ vfs: there }, file);
          const kept = files[pick % files.length]!;
          const first = yield* visit(far, name);
          for (const entry of yield* first.vfs.list(first.vfs.root)) {
            if (entry.name === kept.name) yield* first.vfs.file(entry.id);
          }
          state.error = away;
          const near = yield* visit(far, name);
          const { vfs, held } = near;
          const entries = yield* vfs.list(vfs.root);
          expect(entries).toHaveLength(files.length);
          for (const entry of entries) {
            if (entry.kind === "folder") continue;
            const file = yield* held(entry);
            expect(file?.name ?? entry.name).toBe(entry.name);
            expect(yield* text(file)).toBe(
              entry.name === kept.name ? kept.text : null,
            );
            yield* near.letGo(entry);
            expect(yield* near.held(entry)).toBe(null);
          }
        }).pipe(Effect.runPromise),
      ),
    ));

  it("says what waits for whom, and gives up what one person has here", () =>
    fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(person, { minLength: 2, maxLength: 3 }),
        files,
        (people, files) =>
          Effect.gen(function* () {
            newBrowser();
            const { far, state, there } = yield* drive;
            yield* there.makeFolder(there.root, "seen");
            for (const name of people) {
              state.error = null;
              const near = yield* visit(far, name);
              yield* near.vfs.list(near.vfs.root);
              state.error = away;
              const { id } = yield* near.vfs.makeFolder(near.vfs.root, "new");
              for (const file of files) {
                const made = yield* put(near, file, id);
                expect(yield* text(yield* near.held(made))).toBe(file.text);
              }
            }
            const waiting = yield* waitingHere;
            expect(new Set(waiting.map(({ name }) => name))).toEqual(
              new Set(people),
            );
            for (const one of waiting) {
              expect(one.waiting.map(({ name }) => name)).toEqual([
                "new",
                ...files.map(({ name }) => name),
              ]);
            }

            const [gone = ""] = people;
            const isGone = (name: string) => name === gone;
            yield* forgetRead(isGone);
            // What waits is nowhere else.
            expect(yield* waitingHere).toHaveLength(people.length);
            yield* forgetWaiting(isGone);
            expect(yield* waitingHere).toHaveLength(people.length - 1);
            for (const name of people) {
              const { vfs } = yield* visit(far, name);
              const listed = Effect.map(vfs.list(vfs.root), (all) =>
                all.map(({ name }) => name),
              );
              expect(yield* Effect.orElseSucceed(listed, () => null)).toEqual(
                name === gone ? null : ["seen", "new"],
              );
            }
          }).pipe(Effect.runPromise),
      ),
    ));

  it("gives the id that the drive knows once a file is there", () =>
    fc.assert(
      fc.asyncProperty(person, files, (name, files) =>
        Effect.gen(function* () {
          newBrowser();
          const { far, there } = yield* drive;
          const near = yield* visit(far, name);
          const made = yield* Effect.forEach(files, (file) => put(near, file));
          const before = yield* near.real;
          for (const { id } of made) expect(before(id)).toBe(id);
          yield* near.send;
          const real = yield* near.real;
          const ids = (yield* there.list(there.root)).map(({ id }) => id);
          expect(new Set(made.map(({ id }) => real(id)))).toEqual(new Set(ids));
          for (const id of ids) expect(real(id)).toBe(id);
        }).pipe(Effect.runPromise),
      ),
    ));

  it("shows nothing of a drive that is shut", () =>
    Effect.gen(function* () {
      const { far, state } = yield* drive;
      const { vfs } = yield* visit(far, "someone");
      yield* vfs.list(vfs.root);
      state.error = new Denied();
      expect(yield* Effect.flip(vfs.list(vfs.root))).toBe(state.error);
      state.error = away;
      expect(yield* Effect.flip(vfs.list(vfs.root))).toBe(away);
    }).pipe(Effect.runPromise));
});
