import type { Vfs } from "./vfs";
import { Deferred, Effect, Fiber, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Full, Unavailable } from "./errors";
import { makeMemory } from "./memory";
import { makeOutbox } from "./outbox";
import { describeLaws } from "./testings/laws";
import { pageTurn } from "./turns";
import { contentsOf } from "./vfs";

type Place = typeof Vfs.Service;

const no = new Unavailable({ message: "No" });
const contents = (text: string) => contentsOf(new Blob([text]));
const add = (place: Place, folder: string, name: string, text: string) =>
  place.create({ folder, name, ...contents(text) });
const textOf = (place: Place, id: string) =>
  Effect.flatMap(place.file(id), (file) => Effect.promise(() => file.text()));

/** All files of a place, as their paths and what they hold. */
const filesOf = (
  place: Place,
  folder = place.root,
  path = "",
): Effect.Effect<ReadonlyArray<readonly [string, string]>, unknown> =>
  Effect.gen(function* () {
    const found: Array<readonly [string, string]> = [];
    for (const { kind, id, name } of yield* place.list(folder)) {
      const at = `${path}/${name}`;
      if (kind === "folder") found.push(...(yield* filesOf(place, id, at)));
      else found.push([at, yield* textOf(place, id)]);
    }
    return found;
  });

const holds = (place: Place, text: string) =>
  Effect.map(filesOf(place), (all) => all.some(([, held]) => held === text));

/** A place with a network before it, which comes and goes. */
function behindNetwork(place: Place) {
  const network = { isThere: true, losesAnswer: false, hasLost: false };
  const ask = <A, E>(run: Effect.Effect<A, E>) =>
    Effect.suspend((): Effect.Effect<A, E | Unavailable> =>
      network.isThere ? run : Effect.fail(no),
    );
  /** What was asked for is done, and nobody hears of it. */
  const write = <A, E>(run: Effect.Effect<A, E>) =>
    ask(
      Effect.flatMap(run, (answer) =>
        Effect.suspend(() => {
          if (!network.losesAnswer) return Effect.succeed(answer);
          Object.assign(network, { losesAnswer: false, hasLost: true });
          return Effect.fail(no);
        }),
      ),
    );
  const far: Place = {
    ...place,
    list: (id) => ask(place.list(id)),
    stat: (id) => ask(place.stat(id)),
    file: (id) => ask(place.file(id)),
    read: (...asked) =>
      Stream.suspend(() =>
        network.isThere ? place.read(...asked) : Stream.fail(no),
      ),
    create: (file) => write(place.create(file)),
    replace: (id, given) => write(place.replace(id, given)),
    makeFolder: (folder, name) => write(place.makeFolder(folder, name)),
    remove: (id) => ask(place.remove(id)),
  };
  return { far, network };
}

describeLaws(
  "files that wait",
  Effect.gen(function* () {
    return makeOutbox(yield* makeMemory, yield* makeMemory).vfs;
  }),
);

describeLaws(
  "files and folders that all wait",
  Effect.gen(function* () {
    const memory = yield* makeMemory;
    const far = { ...memory, makeFolder: () => Effect.fail(no) };
    return makeOutbox(far, yield* makeMemory).vfs;
  }),
);

describeLaws(
  "files that arrive after each step",
  Effect.gen(function* () {
    const { vfs, send } = makeOutbox(yield* makeMemory, yield* makeMemory);
    const sent = <A, E>(run: Effect.Effect<A, E>) =>
      Effect.tap(run, () => Effect.orDie(send));
    return {
      ...vfs,
      create: (file) => sent(vfs.create(file)),
      replace: (id, given) => sent(vfs.replace(id, given)),
      remove: (id) => sent(vfs.remove(id)),
    } satisfies Place;
  }),
);

describeLaws(
  "files that cannot be kept nearby",
  Effect.gen(function* () {
    const near: Place = {
      ...(yield* makeMemory),
      create: () => Effect.fail(new Full()),
    };
    return makeOutbox(yield* makeMemory, near).vfs;
  }),
);

describe("makeOutbox", () => {
  const name = fc.constantFrom("a.jpg", "a (2).jpg", "b");
  const pick = fc.nat();
  const step = fc.oneof(
    {
      weight: 4,
      arbitrary: fc.record({ do: fc.constant("create"), name, pick }),
    },
    { weight: 2, arbitrary: fc.record({ do: fc.constant("replace"), pick }) },
    fc.record({ do: fc.constant("folder"), name, pick }),
    fc.record({ do: fc.constant("remove"), pick }),
    {
      weight: 2,
      arbitrary: fc.record({ do: fc.constant("other"), name, pick }),
    },
    fc.record({ do: fc.constant("other removes"), pick }),
    { weight: 2, arbitrary: fc.record({ do: fc.constant("network") }) },
    { weight: 2, arbitrary: fc.record({ do: fc.constant("send") }) },
    fc.record({ do: fc.constant("lose an answer") }),
    fc.record({ do: fc.constant("next visit") }),
  );

  it("loses nothing and doubles nothing, whatever the network and others do", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 25 }), (steps) =>
        Effect.gen(function* () {
          const [there, near] = [yield* makeMemory, yield* makeMemory];
          const { far, network } = behindNetwork(there);
          let outbox = makeOutbox(far, near);
          let count = 0;
          /** What each file that was saved holds, by its id. */
          const mine = new Map<string, string>();
          /** What was written over or removed since. */
          const past = new Set<string>();
          const forget = (id: string) => past.add(mine.get(id)!);
          const folders = [there.root];
          /** Files of the other device, by what they hold. */
          const theirs = new Set<string>();
          const at = <A>(all: readonly A[], index: number) =>
            all[index % all.length];

          for (const one of steps) {
            // Every text is another, so that each file can be told.
            const text = `${one.do} ${++count}`;
            if (one.do === "create" && "name" in one) {
              const folder = at(folders, one.pick)!;
              const made = yield* Effect.result(
                add(outbox.vfs, folder, one.name, text),
              );
              if (made._tag === "Success") mine.set(made.success.id, text);
            } else if (one.do === "folder" && "name" in one) {
              const made = yield* Effect.result(
                outbox.vfs.makeFolder(at(folders, one.pick)!, one.name),
              );
              if (made._tag === "Success") folders.push(made.success.id);
            } else if (one.do === "replace" && "pick" in one) {
              const id = at([...mine.keys()], one.pick);
              if (id === undefined) continue;
              const done = yield* Effect.result(
                outbox.vfs.replace(id, contents(text)),
              );
              // Without an answer it may have been done, or not.
              if (done._tag === "Success" || (yield* holds(there, text))) {
                forget(id);
                mine.set(id, text);
              }
            } else if (one.do === "remove" && "pick" in one) {
              const id = at([...mine.keys()], one.pick);
              if (id === undefined) continue;
              const done = yield* Effect.result(outbox.vfs.remove(id));
              if (done._tag === "Success") {
                forget(id);
                mine.delete(id);
              }
            } else if (one.do === "other" && "name" in one) {
              const made = yield* Effect.result(
                add(there, there.root, one.name, text),
              );
              if (made._tag === "Success") theirs.add(text);
            } else if (one.do === "other removes" && "pick" in one) {
              const all = yield* there.list(there.root);
              const folder = at(
                all.filter(({ kind }) => kind === "folder"),
                one.pick,
              );
              if (!folder) continue;
              // What had arrived in it goes with it, and nothing else. A file
              // whose answer was lost still waits, and is sent again.
              const waiting = new Set(
                (yield* outbox.waiting).map(({ id }) => id),
              );
              for (const [, text] of yield* filesOf(there, folder.id)) {
                for (const [id, held] of mine) {
                  if (held === text && !waiting.has(id)) mine.delete(id);
                }
              }
              yield* there.remove(folder.id);
            } else if (one.do === "network") {
              network.isThere = !network.isThere;
            } else if (one.do === "send") {
              yield* Effect.ignore(outbox.send);
            } else if (one.do === "lose an answer") {
              network.losesAnswer = true;
            } else if (one.do === "next visit") {
              outbox = makeOutbox(far, near);
            }
          }

          Object.assign(network, { isThere: true, losesAnswer: false });
          yield* outbox.send;
          expect(yield* outbox.waiting).toEqual([]);
          // The one thing that nobody can know: that a file had arrived, when
          // the answer was lost and it was changed before the next try.
          const held = (yield* filesOf(there))
            .map(([, text]) => text)
            .filter((text) => !(network.hasLost && past.has(text)));
          expect(held.sort()).toEqual([...mine.values(), ...theirs].sort());
          for (const [id, text] of mine) {
            expect(yield* textOf(outbox.vfs, id)).toBe(text);
          }
          // Only the journal, and what was given out to be read.
          const names = (yield* near.list(near.root)).map(({ name }) => name);
          expect(names.filter((name) => name !== "journal.json")).toEqual([]);
        }).pipe(Effect.runPromise),
      ),
      {
        numRuns: 300,
        examples: [
          // It arrived as "a (3).jpg", and "a (2).jpg" became free since.
          [
            [
              { do: "create", name: "a.jpg", pick: 0 },
              { do: "folder", name: "a (2).jpg", pick: 0 },
              { do: "network" },
              { do: "lose an answer" },
              { do: "network" },
              { do: "other", name: "a.jpg", pick: 0 },
              { do: "send" },
              { do: "other removes", pick: 0 },
            ],
          ],
          // It arrived in a folder that was removed before the next try.
          [
            [
              { do: "folder", name: "a.jpg", pick: 0 },
              { do: "lose an answer" },
              { do: "create", name: "a.jpg", pick: 1 },
              { do: "send" },
              { do: "other removes", pick: 0 },
            ],
          ],
        ],
      },
    );
  });

  it("sends nothing again before it knows what became of the last try", () =>
    fc.assert(
      fc.asyncProperty(name, (name) =>
        Effect.gen(function* () {
          const [there, near] = [yield* makeMemory, yield* makeMemory];
          const { far, network } = behindNetwork(there);
          // As it was last seen, which was before the file came.
          const stale = { ...far, list: () => Effect.succeed([]) };
          let isHeard = false;
          const { vfs, send, waiting } = makeOutbox(stale, near, {
            listNow: (id) => (isHeard ? far.list(id) : Effect.fail(no)),
          });
          yield* add(vfs, vfs.root, name, "one");
          network.losesAnswer = true;
          yield* Effect.flip(send);
          const arrived = yield* there.list(there.root);
          expect(yield* Effect.flip(send)).toBe(no);
          isHeard = true;
          yield* send;
          expect(yield* waiting).toEqual([]);
          expect(yield* there.list(there.root)).toEqual(arrived);
        }).pipe(Effect.runPromise),
      ),
    ));

  it("shows a file at once, and keeps its id when it has arrived", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      const { far, network } = behindNetwork(there);
      const { vfs, send, waiting } = makeOutbox(far, near);
      const made = yield* add(vfs, vfs.root, "a.jpg", "one");
      expect(yield* vfs.list(vfs.root)).toEqual([made]);
      expect(yield* waiting).toEqual([{ ...made, folder: vfs.root }]);
      expect(yield* there.list(there.root)).toEqual([]);
      network.isThere = false;
      expect(yield* Effect.flip(send)).toBe(no);
      expect(yield* textOf(vfs, made.id)).toBe("one");
      network.isThere = true;
      // Another device was first.
      yield* add(there, there.root, "a.jpg", "other");
      yield* send;
      const entries = yield* vfs.list(vfs.root);
      expect(entries.map(({ name }) => name)).toEqual(["a.jpg", "a (2).jpg"]);
      expect(entries[1]!.id).toBe(made.id);
      // The revision that it had here is as good as the one there.
      const over = made.revision;
      yield* vfs.replace(made.id, { ...contents("two"), over });
      const late = vfs.replace(made.id, { ...contents("three"), over });
      expect(yield* Effect.flip(late)).toMatchObject({ _tag: "Changed" });
      expect((yield* filesOf(there)).map(([, text]) => text)).toEqual([
        "other",
        "two",
      ]);
    }).pipe(Effect.runPromise));

  it("sends what was written, or removed, while it was on its way", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      const isOnItsWay = yield* Deferred.make<void>();
      const gate = yield* Deferred.make<void>();
      const far: Place = {
        ...there,
        create: (file) =>
          Effect.gen(function* () {
            const made = yield* there.create(file);
            // Only the first waits: after that the gate is open.
            yield* Deferred.succeed(isOnItsWay, undefined);
            yield* Deferred.await(gate);
            return made;
          }),
      };
      const { vfs, send } = makeOutbox(far, near);
      const { id } = yield* add(vfs, vfs.root, "a", "one");
      const sending = yield* Effect.forkChild(send);
      yield* Deferred.await(isOnItsWay);
      yield* vfs.replace(id, contents("two"));
      const { id: gone } = yield* add(vfs, vfs.root, "b", "three");
      yield* vfs.remove(gone);
      yield* Deferred.succeed(gate, undefined);
      yield* Fiber.join(sending);
      expect(yield* filesOf(there)).toEqual([["/a", "two"]]);
    }).pipe(Effect.runPromise));

  it("works for two pages at once", () =>
    Effect.gen(function* () {
      const [far, near] = [yield* makeMemory, yield* makeMemory];
      const turns = { journalTurn: pageTurn(), sendTurn: pageTurn() };
      const pages = [
        makeOutbox(far, near, turns),
        makeOutbox(far, near, turns),
      ];
      yield* Effect.forEach(
        Array.from({ length: 20 }, (_, index) => index),
        (index) => {
          const { vfs, send } = pages[index % 2]!;
          const made = add(vfs, vfs.root, `${index}`, `${index}`);
          return Effect.andThen(made, send);
        },
        { concurrency: "unbounded" },
      );
      const held = (yield* filesOf(far)).map(([, text]) => Number(text));
      expect(held.sort((a, b) => a - b)).toEqual(
        Array.from({ length: 20 }, (_, index) => index),
      );
    }).pipe(Effect.runPromise));

  it("leaves a journal that it can't read alone, and asks the far place", () =>
    Effect.gen(function* () {
      const [far, near] = [yield* makeMemory, yield* makeMemory];
      const newer = `{"format":2}`;
      yield* add(near, near.root, "journal.json", newer);
      const { vfs, send } = makeOutbox(far, near);
      yield* add(vfs, vfs.root, "a", "one");
      expect(yield* filesOf(far)).toEqual([["/a", "one"]]);
      expect(yield* Effect.flip(send)).toMatchObject({ _tag: "Unavailable" });
      expect(yield* filesOf(near)).toEqual([["/journal.json", newer]]);
    }).pipe(Effect.runPromise));
});
