import type { Entry } from "@shikanime-studio/vfs";
import { contentsOf, layerMemory, Vfs } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { readFolder } from "./folder";

const name = fc.stringMatching(/^[a-z]\w{0,8}$/);
const names = fc.uniqueArray(name, { minLength: 1, maxLength: 6 });
const same = Effect.succeed((id: string) => id);

const run = <A, E>(effect: Effect.Effect<A, E, Vfs>) =>
  Effect.runPromise(Effect.provide(effect, layerMemory));

it("reads any folder by the way to it, with the names on the way", async () => {
  await fc.assert(
    fc.asyncProperty(names, names, (way, files) =>
      run(
        Effect.gen(function* () {
          const vfs = yield* Vfs;
          const folders: Entry[] = [];
          for (const one of way) {
            const inside = folders.at(-1)?.id ?? vfs.root;
            folders.push(yield* vfs.makeFolder(inside, one));
          }
          const folder = folders.at(-1)?.id ?? vfs.root;
          for (const one of files) {
            const file = new File([one], one);
            yield* vfs.create({ folder, name: one, ...contentsOf(file) });
          }
          const path = folders.map(({ id }) => id).join("/");
          const read = yield* readFolder({ vfs, real: same }, path);
          expect(read.path.map((one) => one.name)).toEqual(way);
          expect(read.entries.map((one) => one.name).sort()).toEqual(
            files.toSorted(),
          );
        }),
      ),
    ),
  );
});

it("does not open a folder by a way that does not lead to it", async () => {
  await fc.assert(
    fc.asyncProperty(names, fc.uuid(), (way, unknown) =>
      run(
        Effect.gen(function* () {
          const vfs = yield* Vfs;
          const [first = "a"] = way;
          const made = yield* vfs.makeFolder(vfs.root, first);
          for (const path of [unknown, `${unknown}/${made.id}`]) {
            const error = yield* Effect.flip(
              readFolder({ vfs, real: same }, path),
            );
            expect(error._tag).toBe("NotFound");
          }
        }),
      ),
    ),
  );
});
