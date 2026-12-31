import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Search } from "./spot-finder-rpcs";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { PhotoParts } from "@shikanime-studio/images/people";
import { connectPorts } from "@shikanime-studio/images/testings/port";
import { Effect, Fiber, Layer, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawPicture } from "../shoot/picture-fixture";
import { bystandersIn } from "./bystanders";
import * as SpotFinder from "./spot-finder";
import { spotFinderLayer, spotsIn } from "./spot-finder-server";

type Read = Parameters<typeof spotFinderLayer>[1];
type Asked<A, E> = (
  finder: typeof SpotFinder.SpotFinder.Service,
) => Effect.Effect<A, E>;

/** Asks a finder in a worker that reads bitmaps this way. */
async function askFinder<A, E>(asked: Asked<A, E>, read?: Read) {
  const { page, worker, moved } = connectPorts();
  const server = spotFinderLayer(
    BrowserWorkerRunner.layerMessagePort(worker),
    read,
  );
  // As with a real one, there is no worker before it is asked for.
  const running: Array<Fiber.Fiber<never, unknown>> = [];
  const spawn = () => {
    running.push(Effect.runFork(Layer.launch(server)));
    return page;
  };
  const answer = await SpotFinder.SpotFinder.pipe(
    Effect.flatMap(asked),
    Effect.result,
    Effect.provide(SpotFinder.layer(spawn)),
    Effect.runPromise,
  );
  await Effect.runPromise(Fiber.interruptAll(running));
  return { answer, moved };
}

/** A bitmap that counts how often it is closed. */
function bitmapOf(width: number, height: number) {
  const state = { closed: 0 };
  const bitmap: ImageBitmap = {
    ...{ width, height },
    close: () => void state.closed++,
  };
  return { bitmap, state };
}

const Side = 120;

/** Someone whose skin fills the middle of a picture, and one far behind. */
function peopleOf(farther: number): FoundPeople {
  const people = new Uint8Array(Side * Side);
  const parts = new Uint8Array(Side * Side * PhotoParts.length);
  for (let at = 0; at < people.length; at++) {
    const [x, y] = [at % Side, Math.floor(at / Side)];
    const isNear = x >= 40 && y >= 10;
    const isFar = x < farther && y >= 50 && y < 80;
    people[at] = isFar ? 1 : 0;
    const part = isNear || isFar ? "face" : "backdrop";
    parts[PhotoParts.indexOf(part) * people.length + at] = 255;
  }
  return {
    ...{ width: Side, height: Side, count: 2, people, parts },
    ...{ outlines: [], faces: [], bodies: [] },
  };
}

const inside = fc.integer({ min: 55, max: 105 });
const searches = fc.record({
  dark: fc.array(fc.tuple(inside, inside), { maxLength: 4 }),
  farther: fc.integer({ min: 8, max: 14 }),
  sensitivity: fc.double({ min: 0, max: 1, noNaN: true }),
  on: fc.constantFrom("skin" as const, "clothes" as const),
});

const caseOf = ({
  dark,
  farther,
  ...how
}: typeof searches extends fc.Arbitrary<infer A> ? A : never) => {
  const picture = drawPicture(Side, Side, (x, y) =>
    dark.some(([left, top]) => Math.hypot(x - left, y - top) < 2)
      ? [120, 70, 60]
      : [220, 180, 160],
  );
  const search: Search = {
    ...{ people: peopleOf(farther), spots: [], ...how },
    photo: { width: Side * 10, height: Side * 10 },
  };
  return { picture, search };
};

describe("spotFinder", () => {
  it("covers what is found without a worker, and lets the bitmap go", async () => {
    await fc.assert(
      fc.asyncProperty(searches.map(caseOf), async ({ picture, search }) => {
        const { bitmap, state } = bitmapOf(Side, Side);
        const { answer, moved } = await askFinder(
          (finder) => finder.blemishes(bitmap, search),
          () => picture,
        );
        expect(answer).toEqual(Result.succeed(spotsIn(picture, search)));
        expect(moved).toEqual([bitmap]);
        expect(state.closed).toBe(1);
      }),
      { numRuns: 20 },
    );
  });

  it("says why it could not look, and lets the bitmap go", async () => {
    await fc.assert(
      fc.asyncProperty(
        searches.map(caseOf),
        fc.string(),
        async ({ search }, words) => {
          const { bitmap, state } = bitmapOf(Side, Side);
          const { answer } = await askFinder(
            (finder) => finder.blemishes(bitmap, search),
            () => {
              throw new Error(words);
            },
          );
          expect(answer).toMatchObject({ failure: { _tag: "SearchFailed" } });
          expect(state.closed).toBe(1);
        },
      ),
      { numRuns: 5 },
    );
  });

  it("finds who is in the background as without a worker", async () => {
    await fc.assert(
      fc.asyncProperty(searches.map(caseOf), async ({ search }) => {
        const { people, photo } = search;
        const { answer } = await askFinder((finder) =>
          finder.bystanders(people, photo),
        );
        const found = bystandersIn(people, photo);
        expect(found).toHaveLength(1);
        expect(answer).toEqual(Result.succeed(found));
      }),
      { numRuns: 10 },
    );
  });
});
