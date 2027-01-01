import type { Details, SaidDetails } from "@shikanime-studio/images";
import type { FileItem } from "../photos/fs";
import { NoDetails, readDetails, tidyDetails } from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { anySaid } from "@shikanime-studio/images/testings/details";
import { Effect, Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { draw, jpeg, projectWith } from "../../testings/project-photos";
import { readAllDetails, writeDetails } from "./write-details";

/** Reads without a worker. */
const reader = Layer.mock(PhotoReader, {
  details: (source) => readDetails(source),
});
const run = <A, E>(work: Effect.Effect<A, E, PhotoReader>) =>
  Effect.runPromise(Effect.provide(work, reader));

const picture = fc.array(fc.nat(255), { minLength: 12, maxLength: 40 });
const kinds = fc.constantFrom(
  ...[["a.jpg"], ["a.raf"], ["a.arw"], ["a.png"], ["a.webp"], ["a.heic"]],
  ...[
    ["a.jpg", "a.arw"],
    ["a.JPG", "a.RAF"],
  ],
);
/** Others here only have the name of their format, and are refused. */
const isJpeg = (name: string) => name.toLowerCase().endsWith(".jpg");

/** As it is read again: six digits of a degree are ten centimeters. */
const near = ({ place, ...rest }: Details) => ({
  ...rest,
  place: place && {
    latitude: expect.closeTo(place.latitude, 5),
    longitude: expect.closeTo(place.longitude, 5),
  },
});

describe("writeDetails", () => {
  it("writes what is read again, and changes no file that can't hold it", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[kinds, picture, fc.array(anySaid, { maxLength: 3 })],
        async (names, picture, changes) => {
          const { place, look, contents } = await projectWith(names, picture);
          const first = await look();
          const item: FileItem = first[0]!;
          let expected: Details = NoDetails;
          for (const change of changes) {
            const said: SaidDetails = tidyDetails(change);
            expected = { ...expected, ...said };
            await run(writeDetails({ place, item, draw }, () => change));
            const [now] = await look();
            expect(await run(readAllDetails(place, now!))).toEqual(
              near(expected),
            );
          }
          const after = await contents();
          const end = jpeg(picture).slice(2);
          for (const name of names) {
            const bytes = after.get(name)!;
            if (isJpeg(name))
              expect(bytes.slice(-end.length)).toEqual([...end]);
            else expect(bytes).toEqual([...jpeg(picture)]);
          }
          // One for the photo, which is still one.
          expect((await look()).length).toBe(1);
        },
      ),
    );
  });
});
