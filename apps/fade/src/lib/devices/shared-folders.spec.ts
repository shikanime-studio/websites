// @vitest-environment node
import type { Shareable } from "./shared-folders";
import { Denied, NotFound } from "@shikanime-studio/vfs";
import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FakeFolder } from "../../testings/shared-folders";
import { isHandle } from "../projects/place";
import { makeSharedFolders } from "./shared-folders";

beforeAll(() => {
  vi.stubGlobal("FileSystemDirectoryHandle", FakeFolder);
});
afterAll(() => {
  vi.unstubAllGlobals();
});

const name = fc.stringMatching(/^[a-z]{1,8}$/);
const texts = fc.dictionary(name, fc.string(), {
  maxKeys: 4,
  noNullPrototype: true,
});
const permission = fc.constantFrom<PermissionState>(
  "granted",
  "prompt",
  "denied",
);

const sourceOf = (id: string, folder: unknown): Shareable => ({
  ...{ id, name: `Folder ${id}`, kept: isHandle(folder) ? folder : null },
});
const textOf = (bytes: readonly Uint8Array<ArrayBuffer>[]) =>
  new Blob([...bytes]).text();

describe("the folders that other devices see", () => {
  it("are those that may be read, with what is in them", async () => {
    const folders = fc.dictionary(name, fc.tuple(texts, permission), {
      maxKeys: 4,
      noNullPrototype: true,
    });
    await fc.assert(
      fc.asyncProperty(folders, async (folders) => {
        const all = Object.entries(folders);
        const place = makeSharedFolders(
          Effect.succeed([
            ...all.map(([id, [texts, permission]]) =>
              sourceOf(id, new FakeFolder(id, texts, permission)),
            ),
            { id: "away", name: "In the drive", kept: null },
          ]),
        );
        const allowed = all.filter(([, [, may]]) => may === "granted");
        const top = await Effect.runPromise(place.list(place.root));
        expect(top.map(({ id }) => id)).toEqual(allowed.map(([id]) => id));
        for (const [id, [texts]] of allowed) {
          const files = await Effect.runPromise(place.list(id));
          expect(files.map(({ name }) => name)).toEqual(Object.keys(texts));
          for (const file of files) {
            expect(await Effect.runPromise(place.stat(file.id))).toEqual(file);
            const bytes = await Effect.runPromise(
              Stream.runCollect(place.read(file.id)),
            );
            expect(await textOf(bytes)).toBe(texts[file.name]);
          }
        }
        for (const [id, [, may]] of all) {
          if (may === "granted") continue;
          const refused = await Effect.runPromise(Effect.flip(place.list(id)));
          expect(refused).toBeInstanceOf(NotFound);
        }
      }),
      { numRuns: 40 },
    );
  });

  it("show a folder once, however many projects have it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom("a", "b", "c"), { maxLength: 8 }),
        async (entries) => {
          const place = makeSharedFolders(
            Effect.succeed(
              entries.map((entry, at) =>
                sourceOf(`${at}`, new FakeFolder(entry, {}, "granted", entry)),
              ),
            ),
          );
          const top = await Effect.runPromise(place.list(place.root));
          expect(top).toHaveLength(new Set(entries).size);
        },
      ),
    );
  });

  it("are gone with their project, and can't be changed", async () => {
    await fc.assert(
      fc.asyncProperty(name, texts, async (id, texts) => {
        const sources = [sourceOf(id, new FakeFolder(id, texts))];
        const place = makeSharedFolders(Effect.sync(() => [...sources]));
        const run = Effect.runPromise;
        expect(await run(place.list(place.root))).toHaveLength(1);
        const file = { folder: id, name: "x", size: 0, bytes: Stream.empty };
        for (const change of [
          place.remove(id),
          Effect.asVoid(place.makeFolder(id, "more")),
          Effect.asVoid(place.create(file)),
        ]) {
          expect(await run(Effect.flip(change))).toBeInstanceOf(Denied);
        }
        sources.length = 0;
        expect(await run(place.list(place.root))).toEqual([]);
        expect(await run(Effect.flip(place.list(id)))).toBeInstanceOf(NotFound);
      }),
    );
  });
});
