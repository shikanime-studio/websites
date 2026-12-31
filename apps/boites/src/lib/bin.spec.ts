import type { Bin } from "@shikanime-studio/boites-sdk/boxes";
import type { Platform } from "../testings/platform";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  miscounted,
  needed,
  objects,
  startPlatform,
} from "../testings/platform";
import { collect } from "../testings/service";
import { newBox } from "../testings/stores";
import { erase, listBin, putBack } from "./bin";
import { describeBox } from "./boxes";
import { list, makeFolder, move, read, remove, stat } from "./entries";
import { begin, fill, finish } from "./uploads";

vi.setConfig({ testTimeout: 120_000 });

// That devices hear of all this is in `clean.spec.ts`.

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const run = Effect.runPromise;
type Box = Awaited<ReturnType<typeof newBox>>;

const addFile = Effect.fnUntraced(function* (
  { store, box }: Box,
  folder: string,
  name: string,
) {
  const id = crypto.randomUUID();
  yield* begin(store, box, id, { kind: "create", folder, name, size: 1 });
  yield* fill(store, box, { id, part: 0 }, Uint8Array.of(7));
  yield* finish(store, box, id);
  return id;
});
const addFolder = ({ store, box }: Box, folder: string, name: string) =>
  Effect.map(
    makeFolder(store, box, crypto.randomUUID(), { folder, name }),
    ({ id }) => id,
  );

/** Folders in one another, each with a file, from the top down. */
const nest = Effect.fnUntraced(function* (made: Box, depth: number) {
  const levels = [];
  let folder = "root";
  for (let level = 0; level < depth; level++) {
    folder = yield* addFolder(made, folder, `level-${String(level)}`);
    levels.push({ folder, file: yield* addFile(made, folder, "a.jpg") });
  }
  return levels;
});

it("moves and renames anything, but no folder into itself", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 2, max: 4 }),
      fc.nat(),
      fc.nat(),
      async (depth, from, to) => {
        const made = await newBox(platform);
        const { store, box } = made;
        await run(
          Effect.gen(function* () {
            const levels = yield* nest(made, depth);
            const folders = ["root", ...levels.map(({ folder }) => folder)];
            const source = 1 + (from % depth);
            const id = folders[source] ?? "";
            // Itself, and each folder that it holds.
            for (const folder of folders.slice(source)) {
              const inside = move(store, box, id, { folder, name: "moved" });
              expect(yield* Effect.flip(inside)).toMatchObject({
                _tag: "InsideItself",
              });
            }
            const where = { folder: folders[to % source] ?? "", name: "moved" };
            const asked = move(store, box, id, where);
            const entry = { kind: "folder", id, name: "moved" };
            expect(yield* asked).toEqual(entry);
            expect(yield* asked).toEqual(entry);
            expect(yield* list(store, box, where.folder)).toContainEqual(entry);
            // All that it held came with it, and its files did not change.
            for (const { file } of levels) {
              expect(yield* collect(yield* read(store, box, file, {}))).toEqual(
                [7],
              );
            }
          }),
        );
      },
    ),
    { numRuns: 25 },
  );
});

it("refuses a name that is taken or bad, and a folder that is not there", () =>
  newBox(platform).then((made) =>
    run(
      Effect.gen(function* () {
        const { store, box } = made;
        const [one, two] = [
          yield* addFile(made, "root", "one"),
          yield* addFile(made, "root", "two"),
        ];
        const tag = (id: string, folder: string, name: string) =>
          Effect.map(
            Effect.flip(move(store, box, id, { folder, name })),
            ({ _tag }) => _tag,
          );
        expect(yield* tag(one, "root", "two")).toBe("NameTaken");
        expect(yield* tag(one, "root", "a/b")).toBe("BadName");
        expect(yield* tag(one, two, "x")).toBe("NotFound");
        expect(yield* tag(one, "elsewhere", "x")).toBe("NotFound");
        expect(yield* tag("nothing", "root", "x")).toBe("NotFound");
        expect(yield* list(store, box, "root")).toMatchObject([
          { id: one, name: "one" },
          { id: two, name: "two" },
        ]);
      }),
    ),
  ));

it("never makes folders hold each other, moved at the same moment", async () => {
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 2, max: 4 }), async (count) => {
      const made = await newBox(platform);
      const { store, box } = made;
      await run(
        Effect.gen(function* () {
          const folders = yield* Effect.forEach(
            [...Array.from({ length: count }).keys()],
            (at) => addFolder(made, "root", String(at)),
          );
          yield* Effect.forEach(
            folders,
            (id, at) =>
              Effect.exit(
                move(store, box, id, {
                  folder: folders[(at + 1) % count] ?? "",
                  name: "moved",
                }),
              ),
            { concurrency: "unbounded" },
          );
          const reached: string[] = [];
          const queue = ["root"];
          for (const folder of queue) {
            for (const { id } of yield* list(store, box, folder)) {
              reached.push(id);
              queue.push(id);
            }
          }
          expect(reached.sort()).toEqual([...folders].sort());
        }),
      );
    }),
    { numRuns: 15 },
  );
});

it("shows each deletion once, the last first, and puts back what went with it", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 4 }),
      fc.nat(),
      fc.boolean(),
      fc.integer({ min: 1, max: 3 }),
      async (depth, pick, isFileFirst, mostDeletions) => {
        const made = await newBox(platform, { policy: { mostDeletions } });
        const { store, box } = made;
        await run(
          Effect.gen(function* () {
            const levels = yield* nest(made, depth);
            const top = levels[0]?.folder ?? "";
            const { file } = levels[pick % depth] ?? { file: "" };
            const deleted = [top];
            if (isFileFirst) {
              yield* remove(store, box, file);
              deleted.push(file);
            }
            yield* remove(store, box, top);
            const other = yield* addFile(made, "root", "other");
            yield* remove(store, box, other);
            deleted.unshift(other);

            const shown: string[] = [];
            let before: number | null = Number.MAX_SAFE_INTEGER;
            while (before !== null) {
              const bin: Bin = yield* listBin(store, box, before);
              shown.push(...bin.items.map(({ entry }) => entry.id));
              before = bin.next;
            }
            expect(shown).toEqual(deleted);

            // Another one took its name in the meantime.
            yield* addFolder(made, "root", "level-0");
            const back = yield* putBack(store, box, top);
            expect(back).toEqual({
              folder: "root",
              entry: { kind: "folder", id: top, name: "level-0 (2)" },
            });
            expect(yield* putBack(store, box, top)).toEqual(back);
            for (const level of levels) {
              const isBack = !(isFileFirst && level.file === file);
              const found = yield* Effect.exit(stat(store, box, level.file));
              expect(found._tag).toBe(isBack ? "Success" : "Failure");
            }
            if (isFileFirst) {
              expect(yield* putBack(store, box, file)).toMatchObject({
                folder: levels[pick % depth]?.folder,
                entry: { id: file, name: "a.jpg" },
              });
            }
          }),
        );
      },
    ),
    { numRuns: 25 },
  );
});

it("puts a file at the top when its folder is gone", async () => {
  const made = await newBox(platform);
  const { store, box } = made;
  await run(
    Effect.gen(function* () {
      const [level] = yield* nest(made, 1);
      if (!level) return;
      yield* remove(store, box, level.file);
      yield* remove(store, box, level.folder);
      expect(yield* putBack(store, box, level.file)).toMatchObject({
        folder: "root",
        entry: { id: level.file },
      });
      const nothing = yield* Effect.flip(putBack(store, box, "nothing"));
      expect(nothing).toMatchObject({ _tag: "NotFound" });
    }),
  );
});

it("gives the room back of what is erased, and leaves the rest", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.constantFrom("keep", "bin", "erase"), { maxLength: 6 }),
      fc.boolean(),
      async (all, isWhole) => {
        const made = await newBox(platform);
        const { store, box } = made;
        await run(
          Effect.gen(function* () {
            const erased: string[] = [];
            for (const [at, what] of all.entries()) {
              const id = yield* addFile(made, "root", String(at));
              if (what !== "keep") yield* remove(store, box, id);
              if (what === "erase") erased.push(id);
            }
            if (isWhole) yield* erase(store, box, undefined);
            else for (const id of erased) yield* erase(store, box, id);
            // What is not in the bin can't be erased.
            for (const { id } of yield* list(store, box, "root")) {
              yield* erase(store, box, id);
            }
            const count = (what: string) =>
              all.filter((one) => one === what).length;
            const inBin = isWhole ? 0 : count("bin");
            const { items } = yield* listBin(store, box, undefined);
            expect(items).toHaveLength(inBin);
            expect(yield* list(store, box, "root")).toHaveLength(count("keep"));
            const { used } = yield* describeBox(store, box);
            expect(used).toBe(count("keep") + inBin);
          }),
        );
        expect(await objects(platform)).toEqual(await needed(platform));
        expect(await miscounted(platform)).toEqual([]);
      },
    ),
    { numRuns: 20 },
  );
});
