import { BrowserWorkerRunner } from "@effect/platform-browser";
import { connectPorts } from "@shikanime-studio/images/testings/port";
import { Effect, Fiber, Layer, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyTiles, drawPicture } from "../../testings/picture";
import { shoots } from "../../testings/shoot";
import { tiltOf } from "../crop/tilt";
import { wallsOf } from "../crop/walls";
import { digestOf, findingsOf } from "./findings";
import { sortShoot } from "./shoot";
import * as ShootJudge from "./shoot-judge";
import { shootJudgeLayer } from "./shoot-judge-server";

type Read = NonNullable<Parameters<typeof shootJudgeLayer>[1]>;
type Asked<A, E> = (
  judge: typeof ShootJudge.ShootJudge.Service,
) => Effect.Effect<A, E>;

/** Asks a judge in a worker that reads pictures this way. */
async function askJudge<A, E>(asked: Asked<A, E>, read?: Read) {
  const { page, worker } = connectPorts();
  const server = shootJudgeLayer(
    BrowserWorkerRunner.layerMessagePort(worker),
    read,
  );
  // As with a real one, there is no worker before it is asked for.
  const running: Array<Fiber.Fiber<never, unknown>> = [];
  const spawn = () => {
    running.push(Effect.runFork(Layer.launch(server)));
    return page;
  };
  const answer = await ShootJudge.ShootJudge.pipe(
    Effect.flatMap(asked),
    Effect.result,
    Effect.provide(ShootJudge.layer(spawn)),
    Effect.runPromise,
  );
  await Effect.runPromise(Fiber.interruptAll(running));
  return answer;
}

const place = fc.double({ min: 0, max: 1, noNaN: true });
const faces = fc.array(
  fc.record({
    person: fc.nat(2),
    part: fc.constantFrom("eyes" as const, "lips" as const),
    soft: fc.constant(0),
    loops: fc.tuple(
      fc.array(fc.tuple(place, place), { minLength: 3, maxLength: 8 }),
    ),
  }),
  { maxLength: 3 },
);

const photos = fc.record({
  picture: anyTiles.map((tiles) =>
    drawPicture(96, 64, (x, y) => tiles(x / 96, y / 64)),
  ),
  file: fc.uint8Array().map((bytes) => new Blob([bytes])),
  outlines: fc.option(faces),
});

describe("shootJudge", () => {
  it("finds in a photo what is found without a worker", async () => {
    await fc.assert(
      fc.asyncProperty(photos, async ({ picture, file, outlines }) => {
        const shown = new Blob();
        const answer = await askJudge(
          (judge) => judge.look({ picture: shown, file, outlines }),
          async (asked) => {
            expect(asked).toBe(shown);
            return picture;
          },
        );
        const digest = await Effect.runPromise(digestOf(file));
        const people = outlines && { outlines };
        expect(answer).toEqual(
          Result.succeed(findingsOf(picture, people, digest)),
        );
      }),
      { numRuns: 20 },
    );
  });

  it("finds how a picture leans as without a worker", async () => {
    const limits = {
      ...{ mostTilt: 8, shortestLine: 0.1, leastLines: 0.1, leastGain: 0.15 },
    };
    await fc.assert(
      fc.asyncProperty(photos, async ({ picture }) => {
        const answer = await askJudge((judge) => judge.tilt(picture, limits));
        expect(answer).toEqual(Result.succeed(tiltOf(picture, limits)));
        const walls = await askJudge((judge) => judge.walls(picture, limits));
        expect(walls).toEqual(Result.succeed(wallsOf(picture, limits)));
      }),
      { numRuns: 10 },
    );
  });

  it("says why a photo could not be looked at", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), async (words) => {
        const photo = { picture: new Blob(), file: new Blob(), outlines: null };
        const answer = await askJudge(
          (judge) => judge.look(photo),
          () => Promise.reject(new Error(words)),
        );
        expect(answer).toMatchObject({ failure: { _tag: "LookFailed" } });
      }),
      { numRuns: 10 },
    );
  });

  it("sorts a shoot as it is sorted without a worker", async () => {
    await fc.assert(
      fc.asyncProperty(shoots, async (shoot) => {
        const answer = await askJudge((judge) => judge.sort(shoot));
        expect(answer).toEqual(Result.succeed(sortShoot(shoot)));
      }),
      { numRuns: 30 },
    );
  });
});
