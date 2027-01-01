import type { Rating, RatingChange } from "./ratings";
import { contentsOf, Vfs } from "@shikanime-studio/vfs";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { draw, jpeg, projectWith } from "../../testings/project-photos";
import { findNoted } from "./found";
import { Flags, NotRated, StarCounts } from "./ratings";
import { hasFileFor, writeRating } from "./write-files";

const { runPromise } = Effect;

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

async function setUp(...project: Parameters<typeof projectWith>) {
  const { look, ...rest } = await projectWith(...project);
  const read = async () => {
    const items = await look();
    const { ratings } = await runPromise(findNoted(items));
    return { ...NotRated, ...ratings.get(items[0]!.key) };
  };
  return { ...rest, look, read };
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
