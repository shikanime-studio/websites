import type { Entry, FileEntry } from "../entry";
import type { WriteError } from "../errors";
import type { NewFile } from "../vfs";
import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isName } from "../entry";
import { Vfs } from "../vfs";

/** What holds of files wherever they are. Every backend is given to it. */

type Bytes = Uint8Array<ArrayBuffer>;

const bytes = fc.uint8Array({ maxLength: 64 }).map((all) => all.slice());
const name = fc.constantFrom(
  "a",
  "b.RAF",
  "ç é",
  "日本.jpg",
  "%2F",
  "constructor",
);

/** What anyone can do, with `pick` to say to which of the files there are. */
const step = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      do: fc.constant("create"),
      name,
      bytes,
      pick: fc.nat(),
    }),
  },
  fc.record({ do: fc.constant("replace"), bytes, pick: fc.nat() }),
  fc.record({ do: fc.constant("folder"), name, pick: fc.nat() }),
  fc.record({ do: fc.constant("remove"), pick: fc.nat() }),
);
const steps = fc.array(step, { maxLength: 15 });

const inChunks = (all: Bytes, size = 7): Stream.Stream<Bytes> =>
  Stream.fromIterable(
    Array.from({ length: Math.ceil(all.length / size) }, (_, index) =>
      all.slice(index * size, (index + 1) * size),
    ),
  );
const contents = (all: Bytes) => ({ size: all.length, bytes: inChunks(all) });

const collect = <E>(stream: Stream.Stream<Bytes, E>) =>
  Effect.map(Stream.runCollect(stream), (chunks) =>
    chunks.flatMap((chunk) => [...chunk]),
  );

/** All there is, as text that says where each thing is. */
const snapshot = Effect.gen(function* () {
  const vfs = yield* Vfs;
  const walk = (id: string, path: string): Effect.Effect<string[], unknown> =>
    Effect.gen(function* () {
      const lines: string[] = [];
      for (const entry of yield* vfs.list(id)) {
        const at = `${path}/${entry.name}`;
        expect(yield* vfs.stat(entry.id)).toEqual(entry);
        if (entry.kind === "folder") {
          lines.push(at, ...(yield* walk(entry.id, at)));
        } else {
          const held = yield* collect(vfs.read(entry.id));
          expect(entry.size).toBe(held.length);
          lines.push(`${at}=${held.join()}`);
        }
      }
      return lines;
    });
  return (yield* walk(vfs.root, "")).sort();
});

export function describeLaws(
  title: string,
  make: Effect.Effect<typeof Vfs.Service>,
  { numRuns = 60 } = {},
) {
  const run = <A, E>(effect: Effect.Effect<A, E, Vfs>) =>
    Effect.runPromise(Effect.provideServiceEffect(effect, Vfs, make));

  describe(title, () => {
    it("keeps what it was given, and nothing else", async () => {
      await fc.assert(
        fc.property(steps, (todo) =>
          run(
            Effect.gen(function* () {
              const vfs = yield* Vfs;
              // The same, as a plain list of what each path holds.
              const model = new Map<string, string>([["", ""]]);
              const ids = new Map([["", vfs.root]]);
              const at = (paths: string[], pick: number) =>
                paths[pick % paths.length];
              const folders = () =>
                [...model].flatMap(([path, held]) =>
                  held === "" ? [path] : [],
                );
              const files = () =>
                [...model].flatMap(([path, held]) =>
                  held === "" ? [] : [path],
                );

              for (const action of todo) {
                if (action.do === "create" || action.do === "folder") {
                  const parent = at(folders(), action.pick)!;
                  const path = `${parent}/${action.name}`;
                  const folder = ids.get(parent)!;
                  const made: Effect.Effect<Entry, unknown> =
                    "bytes" in action
                      ? vfs.create({
                          ...{ folder, name: action.name },
                          ...contents(action.bytes),
                        })
                      : vfs.makeFolder(folder, action.name);
                  if (model.has(path)) {
                    const error = yield* Effect.flip(made);
                    expect(error).toMatchObject({ _tag: "NameTaken" });
                    continue;
                  }
                  const { id, name } = yield* made;
                  expect(name).toBe(action.name);
                  ids.set(path, id);
                  model.set(
                    path,
                    "bytes" in action ? `=${action.bytes.join()}` : "",
                  );
                } else if (action.do === "replace" && "bytes" in action) {
                  const path = at(files(), action.pick);
                  if (path === undefined) continue;
                  yield* vfs.replace(ids.get(path)!, contents(action.bytes));
                  model.set(path, `=${action.bytes.join()}`);
                } else {
                  const path = at([...model.keys()].slice(1), action.pick);
                  if (path === undefined) continue;
                  yield* vfs.remove(ids.get(path)!);
                  for (const other of [...model.keys()]) {
                    if (other === path || other.startsWith(`${path}/`)) {
                      model.delete(other);
                    }
                  }
                }
              }
              const expected = [...model]
                .slice(1)
                .map(([path, held]) => path + held);
              expect(yield* snapshot).toEqual(expected.sort());
            }),
          ),
        ),
        { numRuns },
      );
    });

    it("reads any part of a file", async () => {
      await fc.assert(
        fc.property(bytes, fc.nat(80), fc.nat(80), (all, offset, length) =>
          run(
            Effect.gen(function* () {
              const vfs = yield* Vfs;
              const { id } = yield* vfs.create({
                ...{ folder: vfs.root, name: "a" },
                ...contents(all),
              });
              expect(yield* collect(vfs.read(id, { offset, length }))).toEqual([
                ...all.slice(offset, offset + length),
              ]);
              const file = yield* vfs.file(id);
              expect(file.name).toBe("a");
              const held = yield* Effect.promise(() => file.bytes());
              expect([...held]).toEqual([...all]);
            }),
          ),
        ),
        { numRuns },
      );
    });

    it("changes a part of a file, and nothing around it", async () => {
      const change = fc.record({ from: fc.nat(), taken: fc.nat(), put: bytes });
      const changes = fc.array(change, { minLength: 1, maxLength: 4 });
      await fc.assert(
        fc.property(bytes, changes, (all, todo) =>
          run(
            Effect.gen(function* () {
              const vfs = yield* Vfs;
              let entry = yield* vfs.create({
                ...{ folder: vfs.root, name: "a" },
                ...contents(all),
              });
              const model = [...all];
              for (const { from, taken, put } of todo) {
                const offset = from % (model.length + 1);
                const length = taken % (model.length - offset + 1);
                const { id, revision: over } = entry;
                const part = { offset, length, bytes: put };
                const next: FileEntry = yield* vfs.patch(id, { ...part, over });
                entry = next;
                model.splice(offset, length, ...put);
                expect(entry.size).toBe(model.length);
                expect(yield* collect(vfs.read(id))).toEqual(model);
                const none = { offset: 0, length: 0, bytes: put };
                const late = yield* Effect.flip(
                  vfs.patch(id, { ...none, over: `not ${over}` }),
                );
                expect(late).toMatchObject({ _tag: "Changed" });
                const tooFar = { ...part, offset: model.length + 1 };
                const { revision } = entry;
                const beyond = yield* Effect.flip(
                  vfs.patch(id, { ...tooFar, over: revision }),
                );
                expect(beyond).toMatchObject({ _tag: "WrongSize" });
              }
              expect(yield* snapshot).toEqual([`/a=${model.join()}`]);
            }),
          ),
        ),
        { numRuns },
      );
    });

    it("leaves everything as it was when contents fail or are not as long as announced", async () => {
      const broken = fc.oneof(
        fc.record({ size: fc.nat(100), fails: fc.constant(false) }),
        fc.record({ size: fc.nat(100), fails: fc.constant(true) }),
      );
      await fc.assert(
        fc.property(bytes, broken, (all, { size, fails }) => {
          fc.pre(fails || size !== all.length);
          return run(
            Effect.gen(function* () {
              const vfs = yield* Vfs;
              const { id } = yield* vfs.create({
                ...{ folder: vfs.root, name: "old" },
                ...contents(Uint8Array.of(1, 2, 3)),
              });
              const before = yield* snapshot;
              const given = {
                size: fails ? all.length + 1 : size,
                bytes: fails
                  ? Stream.concat(inChunks(all), Stream.fail("cut"))
                  : inChunks(all),
              };
              const errors = [
                yield* Effect.flip(vfs.replace(id, given)),
                yield* Effect.flip(
                  vfs.create({ folder: vfs.root, name: "new", ...given }),
                ),
              ];
              for (const error of errors) {
                if (fails) expect(error).toBe("cut");
                else expect(error).toMatchObject({ _tag: "WrongSize" });
              }
              expect(yield* snapshot).toEqual(before);
            }),
          );
        }),
        { numRuns },
      );
    });

    it("does not write over a revision that is gone", () =>
      run(
        Effect.gen(function* () {
          const vfs = yield* Vfs;
          const first: FileEntry = yield* vfs.create({
            ...{ folder: vfs.root, name: "a" },
            ...contents(Uint8Array.of(1)),
          });
          const over = first.revision;
          const next = { ...contents(Uint8Array.of(2)), over };
          const second = yield* vfs.replace(first.id, next);
          expect(second.revision).not.toBe(over);
          const late = { ...contents(Uint8Array.of(3)), over };
          const error = yield* Effect.flip(vfs.replace(first.id, late));
          expect(error).toMatchObject({ _tag: "Changed" });
          expect(yield* collect(vfs.read(first.id))).toEqual([2]);
        }),
      ));

    it("lets one of two writes at the same instant win, where it says so", () =>
      run(
        Effect.gen(function* () {
          const vfs = yield* Vfs;
          if (!vfs.abilities.isGuarded) return;
          const { id, revision: over } = yield* vfs.create({
            ...{ folder: vfs.root, name: "a" },
            ...contents(Uint8Array.of(0)),
          });
          const results = yield* Effect.forEach(
            [1, 2, 3, 4],
            (value) =>
              vfs.replace(id, { ...contents(Uint8Array.of(value)), over }).pipe(
                Effect.as(value),
                Effect.catchTag("Changed", () => Effect.succeed(0)),
              ),
            { concurrency: "unbounded" },
          );
          const winners = results.filter((value) => value > 0);
          expect(winners).toHaveLength(1);
          expect(yield* collect(vfs.read(id))).toEqual(winners);
        }),
      ));

    it("refuses names that some place cannot keep", async () => {
      const bad = fc.oneof(
        fc.string().filter((text) => !isName(text)),
        fc.constantFrom("", ".", "..", "a/b", "../a", "a\\b", "a\0", "a."),
      );
      await fc.assert(
        fc.property(bad, (name) =>
          run(
            Effect.gen(function* () {
              const vfs = yield* Vfs;
              const file: NewFile = {
                ...{ folder: vfs.root, name },
                ...contents(Uint8Array.of(1)),
              };
              for (const made of [
                Effect.flip(vfs.create(file)),
                Effect.flip(vfs.makeFolder(vfs.root, name)),
              ]) {
                expect(yield* made).toMatchObject({ _tag: "BadName" });
              }
              expect(yield* snapshot).toEqual([]);
            }),
          ),
        ),
      );
    });

    it("says that what is gone is not found, and keeps the root", () =>
      run(
        Effect.gen(function* () {
          const vfs = yield* Vfs;
          const { id } = yield* vfs.makeFolder(vfs.root, "a");
          // A folder is not a file.
          const isFolder = yield* Effect.flip(vfs.file(id));
          expect(isFolder._tag).toBe("NotFound");
          yield* vfs.remove(id);
          const all: ReadonlyArray<Effect.Effect<unknown, WriteError>> = [
            vfs.stat(id),
            vfs.list(id),
            vfs.remove(id),
            vfs.remove(vfs.root),
            collect(vfs.read(id)),
            vfs.create({
              folder: id,
              name: "b",
              ...contents(new Uint8Array()),
            }),
          ];
          for (const gone of all) {
            expect(yield* Effect.flip(gone)).toMatchObject({
              _tag: "NotFound",
            });
          }
          expect(yield* vfs.list(vfs.root)).toEqual([]);
        }),
      ));
  });
}
