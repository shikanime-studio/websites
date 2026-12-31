import type { NewPhoto } from "../projects/projects";
import type { Rating, RatingChange } from "./ratings";
import type { DrawSmall } from "./write-files";
import { contentsOf, Vfs } from "@shikanime-studio/vfs";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scanPlace } from "../photos/fs";
import { memoryPlace } from "../projects/place-fixture";
import { makeProjectPlace } from "../projects/project-place";
import { addPhotos, createProject, sourceOf } from "../projects/projects";
import { findNoted } from "./found";
import { Flags, NotRated, StarCounts } from "./ratings";
import { hasFileFor, writeRating } from "./write-files";

const { runPromise } = Effect;
const stamp = { id: () => crypto.randomUUID(), now: () => 1 };

/** A JPEG as short as can be: a picture, and no notes at all. */
const jpeg = (picture: readonly number[]) =>
  new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2, ...picture, 0xff, 0xd9]);

const picture = fc.array(fc.nat(255), { minLength: 12, maxLength: 40 });
const change = fc.record(
  { stars: fc.constantFrom(...StarCounts), flag: fc.constantFrom(...Flags) },
  { requiredKeys: [] },
);
const kinds = fc.constantFrom(
  ["a.jpg"],
  ["a.raf"],
  ["a.arw"],
  ["a.jpg", "a.arw"],
  ["a.JPG", "a.RAF"],
);

/** What the engine would draw of any photo. */
const draw: DrawSmall = () =>
  Effect.promise(async () => {
    const canvas = new OffscreenCanvas(3, 2);
    canvas.getContext("2d")!.fillRect(0, 0, 3, 2);
    return canvas.convertToBlob();
  });

async function setUp(
  names: readonly string[],
  picture: readonly number[],
  around: (files: typeof Vfs.Service) => typeof Vfs.Service = (files) => files,
) {
  const { vfs: files } = await memoryPlace(
    names.map((name) => [name, jpeg(picture)] as const),
  );
  // Only the name of a real folder: the files are in memory.
  const folder = await navigator.storage.getDirectory();
  const source = sourceOf("s", "s", folder);
  const entries = await runPromise(files.list(files.root));
  const photos = entries.map(({ id, name }): NewPhoto => ({
    ...{ file: id, fileName: name, size: 1 },
  }));
  const project = addPhotos(
    createProject("p", stamp),
    ...([source, photos, stamp] as const),
  );
  const place = makeProjectPlace(project, new Map([["s", around(files)]]));
  const look = () => runPromise(scanPlace(place.vfs, place));
  const contents = async () => {
    const all = new Map<string, readonly number[]>();
    for (const { id, name } of await runPromise(files.list(files.root))) {
      const file = await runPromise(files.file(id));
      all.set(name, [...(await file.bytes())]);
    }
    return all;
  };
  const read = async () => {
    const items = await look();
    const { ratings } = await runPromise(findNoted(items));
    return { ...NotRated, ...ratings.get(items[0]!.key) };
  };
  return { place, look, contents, read };
}

const isRaw = (name: string) => /ra[fw]$|arw$/i.test(name);

describe("writeRating", () => {
  it("writes what is found again, and never into a RAW", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[kinds, picture, fc.array(change, { maxLength: 4 })],
        async (names, picture, changes) => {
          const { place, look, contents, read } = await setUp(names, picture);
          const [item] = await look();
          expect(hasFileFor(place, item!)).toBe(true);
          let rating: Rating = NotRated;
          for (const change of changes) {
            rating = { ...rating, ...change };
            await runPromise(
              writeRating(place, item!, { change, rating, draw }),
            );
            expect(await read()).toEqual(rating);
          }
          const after = await contents();
          const end = [0xff, 0xda, 0, 2, ...picture, 0xff, 0xd9];
          for (const name of names) {
            const bytes = after.get(name)!;
            if (isRaw(name)) expect(bytes).toEqual([...jpeg(picture)]);
            else expect(bytes.slice(-end.length)).toEqual(end);
          }
          const isBeside = names.some(isRaw) && changes.length > 0;
          expect(after.size).toBe(names.length + (isBeside ? 1 : 0));
          // The TIFF is one for the photo from now on.
          expect((await look()).length).toBe(1);
        },
      ),
    );
  });

  it("puts the old file back when the disk wrote something else", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[picture, fc.constantFrom(1, 2, 3, 4, 5), fc.nat()],
        async (picture, stars, pick) => {
          const broken = (files: typeof Vfs.Service) =>
            Vfs.from({
              ...files,
              patch: (id, change) =>
                Effect.gen(function* () {
                  yield* files.patch(id, change);
                  const file = yield* files.file(id);
                  const bytes = yield* Effect.promise(() => file.bytes());
                  bytes[pick % bytes.length]! ^= 1;
                  return yield* files.replace(
                    id,
                    contentsOf(new Blob([bytes])),
                  );
                }),
            });
          const { place, look, contents } = await setUp(
            ...([["a.jpg"], picture, broken] as const),
          );
          const [item] = await look();
          const change: RatingChange = { stars: stars as Rating["stars"] };
          const result = await runPromise(
            Effect.result(
              writeRating(place, item!, {
                ...{ change, draw },
                rating: { ...NotRated, ...change },
              }),
            ),
          );
          expect(Result.isFailure(result) && result.failure._tag).toBe(
            "PutBack",
          );
          expect((await contents()).get("a.jpg")).toEqual([...jpeg(picture)]);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("leaves a file alone whose notes are damaged", async () => {
    const names = ["a.arw", "a.fade.tif"];
    await fc.assert(
      fc.asyncProperty(change, async (change) => {
        fc.pre(change.stars !== undefined || change.flag !== undefined);
        // The file holds a JPEG, which is no TIFF.
        const { place, look, contents } = await setUp(names, [1, 2, 3]);
        const before = (await contents()).get("a.fade.tif");
        const [item] = await look();
        const result = await runPromise(
          Effect.result(
            writeRating(place, item!, {
              ...{ change, draw },
              rating: { ...NotRated, ...change },
            }),
          ),
        );
        expect(Result.isFailure(result) && result.failure._tag).toBe(
          "NotesDamaged",
        );
        expect((await contents()).get("a.fade.tif")).toEqual(before);
      }),
    );
  });
});
