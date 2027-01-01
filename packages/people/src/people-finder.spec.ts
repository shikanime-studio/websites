import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Look } from "./internal/find/part-map";
import type { PeopleError } from "./people-error";
import { createHash } from "node:crypto";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { connectPorts } from "@shikanime-studio/images/testings/port";
import { Effect, Fiber, Layer, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { findBodies } from "./internal/find/bodies";
import { findPeople } from "./internal/find/find-people";
import { findHands } from "./internal/find/hands";
import { PartsReader } from "./internal/model/parts-reader";
import * as PeopleServer from "./internal/worker/people-server";
import { FindFailed, ModelUnavailable } from "./people-error";
import * as PeopleFinder from "./people-finder";
import { anyDoll, foundIn, lookAtBody } from "./testings/body";
import { anyHand, lookAtHands, skinOf } from "./testings/hands";
import { lookAt, lookAtFace, scene } from "./testings/scene";

/** Looks that none of a test is about. */
const unasked = {
  look: () => () => Effect.die("Nobody asked"),
  lookAtFace: () => () => Effect.die("Nobody asked"),
  lookAtBody: () => () => Effect.die("Nobody asked"),
  lookForPalms: () => () => Effect.die("Nobody asked"),
  lookAtHand: () => () => Effect.die("Nobody asked"),
};

/** A photo that can be closed once, and is then of no use. */
const bitmapOf = (size: { width: number; height: number }) => {
  const state = { isOpen: true };
  const bitmap = {
    ...size,
    close: () => {
      expect(state.isOpen).toBe(true);
      state.isOpen = false;
    },
  } as ImageBitmap;
  return { bitmap, state };
};

const digestOf = ({ people, parts, ...sizes }: FoundPeople) => ({
  ...sizes,
  maps: [people, parts].map((map) =>
    createHash("sha256").update(map).digest("hex"),
  ),
});

const reasons: fc.Arbitrary<PeopleError> = fc.oneof(
  fc
    .constantFrom("offline" as const, "missing" as const, "damaged" as const)
    .map((reason) => new ModelUnavailable({ reason })),
  fc.string().map((message) => new FindFailed({ message })),
);

describe("peopleFinder", () => {
  it("answers with what is found in the photo it was given, or why not", async () => {
    const asked = fc.array(
      fc.record({ scene, failure: fc.option(reasons, { nil: undefined }) }),
      { minLength: 1, maxLength: 2 },
    );
    await fc.assert(
      fc.asyncProperty(asked, async (list) => {
        const { page, worker, moved } = connectPorts();
        const photos = list.map((one) => ({
          ...one,
          ...bitmapOf(one.scene.photo),
        }));
        const reader = Layer.succeed(PartsReader, {
          ...unasked,
          look: (bitmap): Look<PeopleError, never> => {
            const one = photos.find((photo) => photo.bitmap === bitmap)!;
            const { photo, figures } = one.scene;
            return one.failure
              ? () => Effect.fail(one.failure!)
              : lookAt(figures, photo);
          },
          lookAtFace: (bitmap) => {
            const one = photos.find((photo) => photo.bitmap === bitmap)!;
            return lookAtFace(one.scene.figures);
          },
        });
        const server = PeopleServer.layer.pipe(
          Layer.provide(reader),
          Layer.provide(BrowserWorkerRunner.layerMessagePort(worker)),
        );
        // As with a real one, there is no worker before it is asked for.
        const workers: Array<Fiber.Fiber<never, unknown>> = [];
        const spawn = () => {
          workers.push(Effect.runFork(Layer.launch(server)));
          return page;
        };
        await Effect.gen(function* () {
          const finder = yield* PeopleFinder.PeopleFinder;
          for (const { bitmap, state, failure, scene } of photos) {
            const answer = yield* Effect.result(finder.find(bitmap));
            const { photo, figures } = scene;
            if (failure) {
              expect(answer).toMatchObject({ failure: { ...failure } });
            } else {
              const found = Effect.runSync(
                findPeople(photo, lookAt(figures, photo), lookAtFace(figures)),
              );
              // Whole maps are slow to compare one number at a time.
              expect(Result.map(answer, digestOf)).toEqual(
                Result.succeed(digestOf(found)),
              );
            }
            expect(state.isOpen).toBe(false);
          }
        }).pipe(Effect.provide(PeopleFinder.layer(spawn)), Effect.runPromise);
        await Effect.runPromise(Fiber.interruptAll(workers));
        expect(workers).toHaveLength(1);
        expect(moved).toEqual(photos.map(({ bitmap }) => bitmap));
      }),
      { numRuns: 10 },
    );
  });

  it("answers with the bodies of people who were found before", async () => {
    await fc.assert(
      fc.asyncProperty(anyDoll, async (doll) => {
        const { page, worker, moved } = connectPorts();
        const photo = { width: 150, height: 100 };
        const { bitmap, state } = bitmapOf(photo);
        const reader = Layer.succeed(PartsReader, {
          ...unasked,
          lookAtBody: () => lookAtBody([doll]),
        });
        const server = PeopleServer.layer.pipe(
          Layer.provide(reader),
          Layer.provide(BrowserWorkerRunner.layerMessagePort(worker)),
        );
        const found = foundIn([doll], photo);
        const running: Array<Fiber.Fiber<never, unknown>> = [];
        const spawn = () => {
          running.push(Effect.runFork(Layer.launch(server)));
          return page;
        };
        const bodies = await PeopleFinder.PeopleFinder.pipe(
          Effect.flatMap((finder) => finder.findBodies(bitmap, found)),
          Effect.provide(PeopleFinder.layer(spawn)),
          Effect.runPromise,
        );
        await Effect.runPromise(Fiber.interruptAll(running));
        expect(bodies).toEqual(
          Effect.runSync(findBodies(found, lookAtBody([doll]))),
        );
        expect(state.isOpen).toBe(false);
        expect(moved).toEqual([bitmap]);
      }),
      { numRuns: 10 },
    );
  });

  it("answers with the hands of people who were found before", async () => {
    await fc.assert(
      fc.asyncProperty(anyHand, async (hand) => {
        const { page, worker, moved } = connectPorts();
        const looks = lookAtHands([hand]);
        const photo = { width: 150, height: 100 };
        const { bitmap, state } = bitmapOf(photo);
        const reader = Layer.succeed(PartsReader, {
          ...unasked,
          lookForPalms: () => looks.forPalms,
          lookAtHand: () => looks.atHand,
        });
        const server = PeopleServer.layer.pipe(
          Layer.provide(reader),
          Layer.provide(BrowserWorkerRunner.layerMessagePort(worker)),
        );
        const found = skinOf([hand], photo);
        const running: Array<Fiber.Fiber<never, unknown>> = [];
        const spawn = () => {
          running.push(Effect.runFork(Layer.launch(server)));
          return page;
        };
        const hands = await PeopleFinder.PeopleFinder.pipe(
          Effect.flatMap((finder) => finder.findHands(bitmap, found)),
          Effect.provide(PeopleFinder.layer(spawn)),
          Effect.runPromise,
        );
        await Effect.runPromise(Fiber.interruptAll(running));
        expect(hands).toEqual(Effect.runSync(findHands(found, looks)));
        expect(state.isOpen).toBe(false);
        expect(moved).toEqual([bitmap]);
      }),
      { numRuns: 10 },
    );
  });
});
